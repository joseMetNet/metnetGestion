import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ACCESS_VIEW, canAccess, type AccessLevel, type ModuleCode } from "@/lib/permissions";
import type { User } from "@/types";
import { getSessionSecret } from "./env";
import { getActiveUser } from "./users";

const SESSION_COOKIE = "session";
const SESSION_DURATION_SECONDS = 8 * 60 * 60;

function sign(payload: string): string {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

function readUserId(token: string): number | null {
  const [userId, expiresAt, signature] = token.split(".");
  if (!userId || !expiresAt || !signature) return null;

  const expected = Buffer.from(sign(`${userId}.${expiresAt}`));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return Number(expiresAt) > Date.now() ? Number(userId) : null;
}

export async function createSession(userId: number): Promise<void> {
  const payload = `${userId}.${Date.now() + SESSION_DURATION_SECONDS * 1000}`;
  (await cookies()).set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function deleteSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = token ? readUserId(token) : null;
  return userId ? getActiveUser(userId) : null;
});

export async function requireUser(): Promise<User> {
  return (await getCurrentUser()) ?? redirect("/login");
}

export async function requireAccess(moduleCode: ModuleCode, level: AccessLevel = ACCESS_VIEW): Promise<User> {
  const user = await requireUser();
  return canAccess(user.permissions, moduleCode, level) ? user : redirect("/");
}
