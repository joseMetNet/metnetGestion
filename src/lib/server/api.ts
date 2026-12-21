import "server-only";
import { NextResponse } from "next/server";
import { getDictionary } from "@/i18n/server";
import { ACCESS_VIEW, canAccess, type AccessLevel, type ModuleCode } from "@/lib/permissions";
import type { User } from "@/types";
import { getCurrentUser } from "./session";

/** An error whose message is safe to show to the client. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

/** Runs a route handler and turns its result or error into a JSON response. */
export async function respondPublic<T>(handler: () => Promise<T>, status = 200): Promise<NextResponse> {
  try {
    return NextResponse.json(await handler(), { status });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, fields: error.fields }, { status: error.status });
    }
    console.error(error);
    const t = await getDictionary().catch(() => null);
    return NextResponse.json({ error: t?.api.unexpected ?? "An unexpected error occurred." }, { status: 500 });
  }
}

interface Access {
  module: ModuleCode;
  level?: AccessLevel;
}

export function respond<T>(access: Access, handler: (user: User) => Promise<T>, status = 200): Promise<NextResponse> {
  return respondPublic(async () => {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, (await getDictionary()).api.authRequired);
    if (!canAccess(user.permissions, access.module, access.level ?? ACCESS_VIEW)) {
      throw new ApiError(403, (await getDictionary()).api.forbidden);
    }
    return handler(user);
  }, status);
}

/** Parses a positive integer, or throws a 400 error. */
export async function parsePositiveInt(value: string, name: string, max = 2_147_483_647): Promise<number> {
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < 1 || number > max) {
    throw new ApiError(400, (await getDictionary()).api.invalidInteger(name, max));
  }
  return number;
}
