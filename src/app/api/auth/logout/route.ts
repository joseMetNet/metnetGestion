import { respondPublic } from "@/lib/server/api";
import { deleteSession } from "@/lib/server/session";

export function POST() {
  return respondPublic(async () => {
    await deleteSession();
    return { success: true };
  });
}
