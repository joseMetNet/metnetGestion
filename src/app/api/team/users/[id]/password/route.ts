import { ACCESS_EDIT } from "@/lib/permissions";
import { parsePositiveInt, respond } from "@/lib/server/api";
import { resetUserPassword } from "@/lib/server/team";

export function POST(_request: Request, { params }: RouteContext<"/api/team/users/[id]/password">) {
  return respond({ module: "Team", level: ACCESS_EDIT }, async (user) =>
    resetUserPassword(user, await parsePositiveInt((await params).id, "id")),
  );
}
