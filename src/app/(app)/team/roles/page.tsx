import { RolesManager } from "@/components/team/RolesManager";
import { requireAccess } from "@/lib/server/session";
import { getRoles } from "@/lib/server/roles";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  const user = await requireAccess("Team");
  const roles = await getRoles();

  return (
    <RolesManager
      roles={roles}
      actor={{ roleCode: user.roleCode, roleTier: user.roleTier, permissions: user.permissions }}
    />
  );
}
