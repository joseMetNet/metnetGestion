import { respond } from "@/lib/server/api";
import { getProjects } from "@/lib/server/projects";
import { getScope } from "@/lib/server/scope";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "Dashboard" }, async (user) => getProjects(await getScope(user)));
}
