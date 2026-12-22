import "server-only";
import { cache } from "react";
import { getDictionary } from "@/i18n/server";
import {
  emptyPermissions,
  isAccessLevel,
  isModuleCode,
  isWithin,
  MODULES,
  type Permissions,
  type RoleCode,
  type RoleDefaults,
} from "@/lib/permissions";
import { isOwnerPermissions, isRoleTier, OWNER_ROLE, toRoleCode, type Role, type RoleInput } from "@/lib/roles";
import type { User } from "@/types";
import { ApiError } from "./api";
import { getPool, sql } from "./db";

const DUPLICATE_KEY_ERRORS = [2601, 2627];

interface RoleRow {
  roleCode: string;
  nameEn: string;
  nameEs: string;
  tier: string;
  isSystem: boolean;
  hasDeveloperProfile: boolean;
  userCount: number;
}

export const getRoles = cache(async (): Promise<Role[]> => {
  const pool = await getPool();
  const [roles, permissions] = await Promise.all([
    pool.request().query<RoleRow>(`
      SELECT r.RoleCode AS roleCode, r.NameEn AS nameEn, r.NameEs AS nameEs, r.Tier AS tier, r.IsSystem AS isSystem,
        r.HasDeveloperProfile AS hasDeveloperProfile,
        (SELECT COUNT(*) FROM dbo.Users AS u WHERE u.RoleCode = r.RoleCode AND u.DeletedAt IS NULL) AS userCount
      FROM dbo.Roles AS r
      WHERE r.DeletedAt IS NULL
      ORDER BY r.SortOrder, r.RoleCode
    `),
    pool
      .request()
      .query<{ roleCode: string; moduleCode: string; accessLevel: number }>(
        "SELECT RoleCode AS roleCode, ModuleCode AS moduleCode, AccessLevel AS accessLevel FROM dbo.RolePermissions",
      ),
  ]);

  const byRole = new Map<string, Permissions>();
  for (const { roleCode, moduleCode, accessLevel } of permissions.recordset) {
    if (!isModuleCode(moduleCode) || !isAccessLevel(accessLevel)) continue;
    const current = byRole.get(roleCode) ?? emptyPermissions();
    current[moduleCode] = accessLevel;
    byRole.set(roleCode, current);
  }

  return roles.recordset
    .filter((row) => isRoleTier(row.tier))
    .map((row) => ({
      roleCode: row.roleCode,
      nameEn: row.nameEn,
      nameEs: row.nameEs,
      tier: isRoleTier(row.tier) ? row.tier : "Member",
      isSystem: row.isSystem,
      hasDeveloperProfile: row.hasDeveloperProfile,
      permissions: byRole.get(row.roleCode) ?? emptyPermissions(),
      userCount: row.userCount,
    }));
});

export async function getRole(roleCode: RoleCode): Promise<Role | undefined> {
  return (await getRoles()).find((role) => role.roleCode === roleCode);
}

export async function getRoleDefaults(): Promise<RoleDefaults> {
  return Object.fromEntries((await getRoles()).map((role) => [role.roleCode, role.permissions]));
}

async function findRole(roleCode: RoleCode): Promise<Role> {
  const role = await getRole(roleCode);
  if (!role) throw new ApiError(404, (await getDictionary()).api.roleNotFound);
  return role;
}

async function assertAllowed(actor: User, input: RoleInput): Promise<void> {
  const t = await getDictionary();
  if (!isWithin(input.permissions, actor.permissions)) throw new ApiError(403, t.api.permissionNotAllowed);
  if (input.tier === "SuperAdmin" && actor.roleTier !== "SuperAdmin") throw new ApiError(403, t.api.roleTierNotAllowed);
}

async function translateDuplicate(error: unknown): Promise<never> {
  if (DUPLICATE_KEY_ERRORS.includes((error as { number?: number }).number ?? 0)) {
    const t = await getDictionary();
    const field = String((error as Error).message).includes("UX_Roles_NameEn") ? "nameEn" : "nameEs";
    throw new ApiError(409, t.api.roleNameInUse, { [field]: t.api.roleNameInUse });
  }
  throw error;
}

async function createDeveloperProfiles(transaction: sql.Transaction, roleCode: RoleCode): Promise<void> {
  await new sql.Request(transaction).input("roleCode", sql.VarChar(30), roleCode).query(`
    INSERT INTO dbo.Developers (FirstName, LastName, Email, IsActive, UserId)
    SELECT u.FirstName, u.LastName, LEFT(u.Email, 100), u.IsActive, u.UserId
    FROM dbo.Users AS u
    WHERE u.RoleCode = @roleCode
      AND u.DeletedAt IS NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.Developers AS d WHERE d.UserId = u.UserId)
      AND NOT EXISTS (SELECT 1 FROM dbo.Developers AS d WHERE d.Email = LEFT(u.Email, 100) AND d.DeletedAt IS NULL)
  `);
}

async function writePermissions(transaction: sql.Transaction, roleCode: RoleCode, permissions: Permissions): Promise<void> {
  await new sql.Request(transaction)
    .input("roleCode", sql.VarChar(30), roleCode)
    .query("DELETE FROM dbo.RolePermissions WHERE RoleCode = @roleCode");
  for (const moduleCode of MODULES) {
    await new sql.Request(transaction)
      .input("roleCode", sql.VarChar(30), roleCode)
      .input("moduleCode", sql.VarChar(30), moduleCode)
      .input("accessLevel", sql.TinyInt, permissions[moduleCode])
      .query("INSERT INTO dbo.RolePermissions (RoleCode, ModuleCode, AccessLevel) VALUES (@roleCode, @moduleCode, @accessLevel)");
  }
}

export async function createRole(actor: User, input: RoleInput): Promise<{ roleCode: RoleCode }> {
  await assertAllowed(actor, input);
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const base = toRoleCode(input.nameEn);
    const taken = await new sql.Request(transaction)
      .input("base", sql.VarChar(30), `${base}%`)
      .query<{ roleCode: string }>("SELECT RoleCode AS roleCode FROM dbo.Roles WITH (UPDLOCK, HOLDLOCK) WHERE RoleCode LIKE @base");
    const codes = new Set(taken.recordset.map((row) => row.roleCode.toLowerCase()));
    let roleCode = base;
    for (let suffix = 2; codes.has(roleCode.toLowerCase()); suffix += 1) roleCode = `${base}${suffix}`;

    await new sql.Request(transaction)
      .input("roleCode", sql.VarChar(30), roleCode)
      .input("nameEn", sql.NVarChar(60), input.nameEn)
      .input("nameEs", sql.NVarChar(60), input.nameEs)
      .input("tier", sql.VarChar(20), input.tier)
      .input("hasDeveloperProfile", sql.Bit, input.hasDeveloperProfile)
      .query(`
        INSERT INTO dbo.Roles (RoleCode, NameEn, NameEs, Tier, SortOrder, IsSystem, HasDeveloperProfile)
        SELECT @roleCode, @nameEn, @nameEs, @tier,
          CASE WHEN MAX(SortOrder) >= 255 THEN 255 ELSE COALESCE(MAX(SortOrder), 0) + 1 END, 0, @hasDeveloperProfile
        FROM dbo.Roles
      `);
    await writePermissions(transaction, roleCode, input.permissions);
    await transaction.commit();
    return { roleCode };
  } catch (error) {
    await transaction.rollback();
    return translateDuplicate(error);
  }
}

export async function updateRole(actor: User, roleCode: RoleCode, input: RoleInput): Promise<void> {
  const t = await getDictionary();
  const role = await findRole(roleCode);
  if (!isWithin(role.permissions, actor.permissions)) throw new ApiError(403, t.api.roleNotManageable);

  const permissionsChanged = MODULES.some((moduleCode) => role.permissions[moduleCode] !== input.permissions[moduleCode]);
  const tierChanged = role.tier !== input.tier;
  if (role.roleCode === OWNER_ROLE && (tierChanged || !isOwnerPermissions(input.permissions))) {
    throw new ApiError(409, t.api.ownerRoleLocked);
  }
  if (role.roleCode === actor.roleCode && (tierChanged || permissionsChanged)) throw new ApiError(403, t.api.cannotEditOwnRole);
  if (tierChanged && role.userCount > 0) throw new ApiError(409, t.api.roleTierLocked, { tier: t.api.roleTierLocked });
  if (tierChanged || permissionsChanged) await assertAllowed(actor, input);

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    await new sql.Request(transaction)
      .input("roleCode", sql.VarChar(30), roleCode)
      .input("nameEn", sql.NVarChar(60), input.nameEn)
      .input("nameEs", sql.NVarChar(60), input.nameEs)
      .input("tier", sql.VarChar(20), input.tier)
      .input("hasDeveloperProfile", sql.Bit, input.hasDeveloperProfile)
      .query(`
        UPDATE dbo.Roles
        SET NameEn = @nameEn, NameEs = @nameEs, Tier = @tier, HasDeveloperProfile = @hasDeveloperProfile,
          UpdatedAt = SYSUTCDATETIME()
        WHERE RoleCode = @roleCode
      `);
    if (permissionsChanged) await writePermissions(transaction, roleCode, input.permissions);
    if (input.hasDeveloperProfile && !role.hasDeveloperProfile) await createDeveloperProfiles(transaction, roleCode);
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    await translateDuplicate(error);
  }
}

export async function deleteRole(actor: User, roleCode: RoleCode): Promise<void> {
  const t = await getDictionary();
  const role = await findRole(roleCode);
  if (role.isSystem) throw new ApiError(409, t.api.roleIsSystem);
  if (!isWithin(role.permissions, actor.permissions)) throw new ApiError(403, t.api.roleNotManageable);

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const users = await new sql.Request(transaction)
      .input("roleCode", sql.VarChar(30), roleCode)
      .query<{ total: number }>(
        "SELECT COUNT(*) AS total FROM dbo.Users WITH (UPDLOCK, HOLDLOCK) WHERE RoleCode = @roleCode AND DeletedAt IS NULL",
      );
    if (users.recordset[0].total > 0) throw new ApiError(409, t.api.roleInUse);
    await new sql.Request(transaction)
      .input("roleCode", sql.VarChar(30), roleCode)
      .input("userId", sql.Int, actor.userId)
      .query(`
        UPDATE dbo.Roles
        SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId, UpdatedAt = SYSUTCDATETIME()
        WHERE RoleCode = @roleCode AND IsSystem = 0 AND DeletedAt IS NULL
      `);
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}
