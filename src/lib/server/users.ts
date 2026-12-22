import "server-only";
import {
  isAccessLevel,
  isModuleCode,
  resolvePermissions,
  type PermissionOverrides,
} from "@/lib/permissions";
import type { User } from "@/types";
import { getPool, sql } from "./db";
import { verifyPassword } from "./password";
import { getRole } from "./roles";

const SELECT_ACTIVE_USER = `
  SELECT UserId AS userId, CONCAT(FirstName, N' ', LastName) AS fullName, Email AS email,
    RoleCode AS roleCode, PasswordHash AS passwordHash
  FROM dbo.Users
  WHERE IsActive = 1 AND DeletedAt IS NULL
`;

interface UserRow {
  userId: number;
  fullName: string;
  email: string;
  roleCode: string;
  passwordHash: string;
}

export async function getPermissionOverrides(userId: number): Promise<PermissionOverrides> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("userId", sql.Int, userId)
    .query<{ moduleCode: string; accessLevel: number }>(
      "SELECT ModuleCode AS moduleCode, AccessLevel AS accessLevel FROM dbo.UserPermissions WHERE UserId = @userId",
    );

  const overrides: PermissionOverrides = {};
  for (const { moduleCode, accessLevel } of result.recordset) {
    if (isModuleCode(moduleCode) && isAccessLevel(accessLevel)) overrides[moduleCode] = accessLevel;
  }
  return overrides;
}

async function toUser(row: UserRow): Promise<User | null> {
  const [role, overrides] = await Promise.all([getRole(row.roleCode), getPermissionOverrides(row.userId)]);
  if (!role) return null;
  return {
    userId: row.userId,
    fullName: row.fullName,
    email: row.email,
    roleCode: row.roleCode,
    roleTier: role.tier,
    permissions: resolvePermissions(role.permissions, overrides),
  };
}

export async function getActiveUser(userId: number): Promise<User | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("userId", sql.Int, userId)
    .query<UserRow>(`${SELECT_ACTIVE_USER} AND UserId = @userId`);
  const row = result.recordset[0];
  return row ? toUser(row) : null;
}

export async function authenticateUser(email: string, password: string): Promise<User | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("email", sql.NVarChar(254), email)
    .query<UserRow>(`${SELECT_ACTIVE_USER} AND Email = @email`);
  const row: UserRow | undefined = result.recordset[0];

  const isValid = await verifyPassword(password, row?.passwordHash);
  if (!row || !isValid) return null;

  await pool.request().input("UserId", sql.Int, row.userId).execute("dbo.RecordUserLogin");
  return toUser(row);
}
