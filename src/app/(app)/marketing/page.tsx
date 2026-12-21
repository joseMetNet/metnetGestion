import { IncidentList } from "@/components/marketing/IncidentList";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { getTimeZone } from "@/lib/server/env";
import { getIncidents } from "@/lib/server/marketing";
import { getProjectOptions } from "@/lib/server/projects";
import { requireAccess } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function MarketingPage() {
  const user = await requireAccess("Marketing");
  const [incidents, projects] = await Promise.all([getIncidents(), getProjectOptions(user)]);

  return (
    <IncidentList
      incidents={incidents}
      projects={projects}
      canCreate={canAccess(user.permissions, "Marketing", ACCESS_EDIT)}
      currentUserId={user.userId}
      timeZone={getTimeZone()}
    />
  );
}
