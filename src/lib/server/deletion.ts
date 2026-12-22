import "server-only";
import { getDictionary } from "@/i18n/server";
import { canDeleteRecords } from "@/lib/roles";
import type { User } from "@/types";
import { ApiError } from "./api";

export async function assertCanDelete(user: User): Promise<void> {
  if (!canDeleteRecords(user)) throw new ApiError(403, (await getDictionary()).deletion.notAllowed);
}
