import "server-only";
import { getDictionary } from "@/i18n/server";
import type { User } from "@/types";
import { ApiError } from "./api";
import { canManageProjects } from "./scope";

export async function assertProjectManager(user: User): Promise<void> {
  if (!(await canManageProjects(user))) throw new ApiError(403, (await getDictionary()).api.forbidden);
}
