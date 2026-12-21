import { respond } from "@/lib/server/api";
import { getActiveDevelopers } from "@/lib/server/developers";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "Projects" }, () => getActiveDevelopers());
}
