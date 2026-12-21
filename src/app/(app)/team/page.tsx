import { TeamManager } from "@/components/team/TeamManager";
import { getTimeZone } from "@/lib/server/env";
import { getRoles } from "@/lib/server/roles";
import { requireAccess } from "@/lib/server/session";
import { getTeam } from "@/lib/server/team";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const user = await requireAccess("Team");
  const [members, roles] = await Promise.all([getTeam(), getRoles()]);

  return (
    <TeamManager
      members={members}
      roles={roles}
      actor={{ userId: user.userId, permissions: user.permissions }}
      timeZone={getTimeZone()}
    />
  );
}
