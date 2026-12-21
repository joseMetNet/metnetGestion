import { notFound } from "next/navigation";
import { IncidentDetailView } from "@/components/marketing/IncidentDetailView";
import { getTimeZone } from "@/lib/server/env";
import { canEditIncident, getIncident } from "@/lib/server/marketing";
import { getProjectOptions } from "@/lib/server/projects";
import { requireAccess } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function IncidentPage({ params }: PageProps<"/marketing/[id]">) {
  const user = await requireAccess("Marketing");
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const incident = await getIncident(Number(id));
  if (!incident) notFound();
  const [projects, canEdit] = await Promise.all([getProjectOptions(user), canEditIncident(user, incident)]);

  return <IncidentDetailView incident={incident} projects={projects} canEdit={canEdit} timeZone={getTimeZone()} />;
}
