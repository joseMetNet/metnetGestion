import "server-only";
import { getDictionary } from "@/i18n/server";
import {
  ACCESS_LEVELS,
  emptyPermissions,
  isAccessLevel,
  isModuleCode,
  isWithin,
  MODULES,
  resolvePermissions,
  type PermissionOverrides,
  type RoleCode,
} from "@/lib/permissions";
import { needsDeveloperProfile, OWNER_ROLE } from "@/lib/roles";
import type { NewUserInput } from "@/lib/team-validation";
import type { TeamMember, User } from "@/types";
import { ApiError } from "./api";
import { getPool, sql } from "./db";
import { generateTemporaryPassword, hashPassword } from "./password";
import { getRole, getRoleDefaults } from "./roles";

const DUPLICATE_KEY_ERRORS = [2601, 2627];

interface MemberRow {
  userId: number | null;
  developerId: number | null;
  firstName: string;
  lastName: string;
  email: string;
  roleCode: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
}

interface StoredUser {
  userId: number;
  roleCode: RoleCode;
  developerId: number | null;
  overrides: PermissionOverrides;
}

function isDuplicateKey(error: unknown): boolean {
  return DUPLICATE_KEY_ERRORS.includes((error as { number?: number }).number ?? 0);
}

async function getAllOverrides(): Promise<Map<number, PermissionOverrides>> {
  const pool = await getPool();
  const result = await pool
    .request()
    .query<{ userId: number; moduleCode: string; accessLevel: number }>(
      "SELECT UserId AS userId, ModuleCode AS moduleCode, AccessLevel AS accessLevel FROM dbo.UserPermissions",
    );

  const overrides = new Map<number, PermissionOverrides>();
  for (const { userId, moduleCode, accessLevel } of result.recordset) {
    if (!isModuleCode(moduleCode) || !isAccessLevel(accessLevel)) continue;
    overrides.set(userId, { ...overrides.get(userId), [moduleCode]: accessLevel });
  }
  return overrides;
}

export async function getTeam(): Promise<TeamMember[]> {
  const pool = await getPool();
  const [members, overrides] = await Promise.all([
    pool.request().query<MemberRow>(`
      SELECT u.UserId AS userId, d.DeveloperId AS developerId, u.FirstName AS firstName, u.LastName AS lastName,
        u.Email AS email, u.RoleCode AS roleCode, u.IsActive AS isActive, u.LastLoginAt AS lastLoginAt
      FROM dbo.Users AS u
      LEFT JOIN dbo.Developers AS d ON d.UserId = u.UserId AND d.DeletedAt IS NULL
      WHERE u.DeletedAt IS NULL
      UNION ALL
      SELECT NULL, d.DeveloperId, d.FirstName, d.LastName, d.Email, NULL, d.IsActive, NULL
      FROM dbo.Developers AS d
      WHERE d.UserId IS NULL AND d.DeletedAt IS NULL
      ORDER BY firstName, lastName
    `),
    getAllOverrides(),
  ]);

  return members.recordset.map((row) => ({
    userId: row.userId,
    developerId: row.developerId,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    roleCode: row.roleCode,
    isActive: row.isActive,
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    overrides: row.userId ? (overrides.get(row.userId) ?? {}) : {},
  }));
}

async function getStoredUser(userId: number): Promise<StoredUser> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("userId", sql.Int, userId)
    .query<{ userId: number; roleCode: string; developerId: number | null }>(`
      SELECT u.UserId AS userId, u.RoleCode AS roleCode, d.DeveloperId AS developerId
      FROM dbo.Users AS u
      LEFT JOIN dbo.Developers AS d ON d.UserId = u.UserId AND d.DeletedAt IS NULL
      WHERE u.UserId = @userId AND u.DeletedAt IS NULL
    `);
  const row = result.recordset[0];
  if (!row) throw new ApiError(404, (await getDictionary()).api.userNotFound);
  const overrides = (await getAllOverrides()).get(userId) ?? {};
  return { userId: row.userId, roleCode: row.roleCode, developerId: row.developerId, overrides };
}

async function assertCanAssignRole(actor: User, roleCode: RoleCode): Promise<{ needsProfile: boolean }> {
  const t = await getDictionary();
  const role = await getRole(roleCode);
  if (!role) throw new ApiError(400, t.validation.roleRequired, { roleCode: t.validation.roleRequired });
  if (!isWithin(role.permissions, actor.permissions)) throw new ApiError(403, t.api.roleNotAllowed);
  return { needsProfile: needsDeveloperProfile(role) };
}

async function assertCanManage(actor: User, target: StoredUser): Promise<void> {
  const t = await getDictionary();
  if (target.userId === actor.userId) throw new ApiError(403, t.api.cannotEditSelf);
  const defaults = await getRoleDefaults();
  const targetPermissions = resolvePermissions(defaults[target.roleCode] ?? emptyPermissions(), target.overrides);
  if (!isWithin(targetPermissions, actor.permissions)) throw new ApiError(403, t.api.userNotManageable);
}

export async function createUser(actor: User, input: NewUserInput): Promise<{ userId: number; temporaryPassword: string }> {
  const { needsProfile } = await assertCanAssignRole(actor, input.roleCode);
  const t = await getDictionary();
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    if (input.developerId) {
      const developer = await new sql.Request(transaction)
        .input("developerId", sql.Int, input.developerId)
        .query<{ userId: number | null }>("SELECT UserId AS userId FROM dbo.Developers WITH (UPDLOCK) WHERE DeveloperId = @developerId AND DeletedAt IS NULL");
      if (developer.recordset.length === 0) throw new ApiError(404, t.api.developerNotFound(input.developerId));
      if (developer.recordset[0].userId) throw new ApiError(409, t.api.developerHasAccount);
    }

    const created = await new sql.Request(transaction)
      .input("FirstName", sql.NVarChar(100), input.firstName)
      .input("LastName", sql.NVarChar(100), input.lastName)
      .input("Email", sql.NVarChar(254), input.email)
      .input("PasswordHash", sql.VarChar(255), passwordHash)
      .input("RoleCode", sql.VarChar(30), input.roleCode)
      .execute<{ userId: number }>("dbo.CreateUser");
    const userId = created.recordset[0].userId;

    if (input.developerId) {
      await new sql.Request(transaction)
        .input("developerId", sql.Int, input.developerId)
        .input("userId", sql.Int, userId)
        .query("UPDATE dbo.Developers SET UserId = @userId, IsActive = 1 WHERE DeveloperId = @developerId");
    } else if (needsProfile) {
      await new sql.Request(transaction)
        .input("firstName", sql.NVarChar(100), input.firstName)
        .input("lastName", sql.NVarChar(100), input.lastName)
        .input("email", sql.NVarChar(100), input.email)
        .input("userId", sql.Int, userId)
        .query(
          "INSERT INTO dbo.Developers (FirstName, LastName, Email, IsActive, UserId) VALUES (@firstName, @lastName, @email, 1, @userId)",
        );
    }

    await transaction.commit();
    return { userId, temporaryPassword };
  } catch (error) {
    await transaction.rollback();
    if (isDuplicateKey(error)) throw new ApiError(409, t.api.emailInUse, { email: t.api.emailInUse });
    throw error;
  }
}

export async function updateUser(
  actor: User,
  userId: number,
  changes: { roleCode?: RoleCode; isActive?: boolean },
): Promise<void> {
  const target = await getStoredUser(userId);
  await assertCanManage(actor, target);
  const needsProfile = changes.roleCode ? (await assertCanAssignRole(actor, changes.roleCode)).needsProfile : false;

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    await new sql.Request(transaction)
      .input("userId", sql.Int, userId)
      .input("roleCode", sql.VarChar(30), changes.roleCode ?? null)
      .input("isActive", sql.Bit, changes.isActive ?? null)
      .query(`
        UPDATE dbo.Users
        SET RoleCode = COALESCE(@roleCode, RoleCode), IsActive = COALESCE(@isActive, IsActive)
        WHERE UserId = @userId;

        UPDATE dbo.Developers
        SET IsActive = COALESCE(@isActive, IsActive)
        WHERE UserId = @userId AND DeletedAt IS NULL;
      `);

    if (needsProfile && !target.developerId) {
      await new sql.Request(transaction).input("userId", sql.Int, userId).query(`
        INSERT INTO dbo.Developers (FirstName, LastName, Email, IsActive, UserId)
        SELECT FirstName, LastName, LEFT(Email, 100), IsActive, UserId FROM dbo.Users WHERE UserId = @userId
      `);
    }
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    if (isDuplicateKey(error)) throw new ApiError(409, (await getDictionary()).api.emailInUse);
    throw error;
  }
}

export async function setUserPermissions(actor: User, userId: number, overrides: PermissionOverrides): Promise<void> {
  const target = await getStoredUser(userId);
  await assertCanManage(actor, target);
  for (const moduleCode of MODULES) {
    const level = overrides[moduleCode];
    if (level !== undefined && level > actor.permissions[moduleCode]) {
      throw new ApiError(403, (await getDictionary()).api.permissionNotAllowed);
    }
  }

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    await new sql.Request(transaction)
      .input("userId", sql.Int, userId)
      .query("DELETE FROM dbo.UserPermissions WHERE UserId = @userId");
    for (const moduleCode of MODULES) {
      const level = overrides[moduleCode];
      if (level === undefined || !ACCESS_LEVELS.includes(level)) continue;
      await new sql.Request(transaction)
        .input("userId", sql.Int, userId)
        .input("moduleCode", sql.VarChar(30), moduleCode)
        .input("accessLevel", sql.TinyInt, level)
        .query("INSERT INTO dbo.UserPermissions (UserId, ModuleCode, AccessLevel) VALUES (@userId, @moduleCode, @accessLevel)");
    }
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function resetUserPassword(actor: User, userId: number): Promise<{ temporaryPassword: string }> {
  const target = await getStoredUser(userId);
  await assertCanManage(actor, target);
  const temporaryPassword = generateTemporaryPassword();

  const pool = await getPool();
  await pool
    .request()
    .input("userId", sql.Int, userId)
    .input("passwordHash", sql.VarChar(255), await hashPassword(temporaryPassword))
    .query("UPDATE dbo.Users SET PasswordHash = @passwordHash WHERE UserId = @userId");
  return { temporaryPassword };
}

export async function deleteUser(actor: User, userId: number): Promise<void> {
  const t = await getDictionary();
  if (userId === actor.userId) throw new ApiError(403, t.deletion.cannotDeleteSelf);
  const target = await getStoredUser(userId);
  await assertCanManage(actor, target);

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const checks = await new sql.Request(transaction)
      .input("userId", sql.Int, userId)
      .input("ownerRole", sql.VarChar(30), OWNER_ROLE)
      .query<{ otherOwners: number; openTasks: number }>(`
        SELECT
          (SELECT COUNT(*) FROM dbo.Users WITH (UPDLOCK, HOLDLOCK)
            WHERE RoleCode = @ownerRole AND IsActive = 1 AND DeletedAt IS NULL AND UserId <> @userId) AS otherOwners,
          (SELECT COUNT(*) FROM dbo.Tasks AS t
            INNER JOIN dbo.Developers AS d ON d.DeveloperId = t.AssigneeId
            WHERE d.UserId = @userId AND t.Status <> 'Completed' AND t.DeletedAt IS NULL) AS openTasks
      `);
    const { otherOwners, openTasks } = checks.recordset[0];
    if (target.roleCode === OWNER_ROLE && otherOwners === 0) throw new ApiError(409, t.deletion.lastOwner);
    if (openTasks > 0) throw new ApiError(409, t.deletion.userHasOpenTasks(openTasks));

    await new sql.Request(transaction)
      .input("userId", sql.Int, userId)
      .input("actorId", sql.Int, actor.userId)
      .query(`
        UPDATE dbo.Users
        SET IsActive = 0, DeletedAt = SYSUTCDATETIME(), DeletedBy = @actorId
        WHERE UserId = @userId AND DeletedAt IS NULL;

        UPDATE e
        SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @actorId
        FROM dbo.EmployeeProfiles AS e
        INNER JOIN dbo.Developers AS d ON d.DeveloperId = e.DeveloperId
        WHERE d.UserId = @userId AND e.DeletedAt IS NULL;

        UPDATE dbo.Developers
        SET IsActive = 0, DeletedAt = SYSUTCDATETIME(), DeletedBy = @actorId
        WHERE UserId = @userId AND DeletedAt IS NULL;
      `);
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}
