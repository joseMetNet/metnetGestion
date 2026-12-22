import "server-only";
import { cache } from "react";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import type { User } from "@/types";
import { getPool, sql } from "./db";

const NO_DEVELOPER = -1;

export interface Scope {
  developerId: number;
}

export const getScope = cache(async (user: User): Promise<Scope | null> => {
  if (user.roleTier !== "Member") return null;
  const pool = await getPool();
  const result = await pool
    .request()
    .input("userId", sql.Int, user.userId)
    .query<{ developerId: number }>("SELECT DeveloperId AS developerId FROM dbo.Developers WHERE UserId = @userId AND DeletedAt IS NULL");
  return { developerId: result.recordset[0]?.developerId ?? NO_DEVELOPER };
});

export async function canManageProjects(user: User): Promise<boolean> {
  return canAccess(user.permissions, "Projects", ACCESS_EDIT) && !(await getScope(user));
}
