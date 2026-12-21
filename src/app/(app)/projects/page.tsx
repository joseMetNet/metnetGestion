import { ProjectList } from "@/components/projects/ProjectList";
import { getToday } from "@/lib/server/env";
import { getProjects } from "@/lib/server/projects";
import { canManageProjects, getScope } from "@/lib/server/scope";
import { requireAccess } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await requireAccess("Projects");
  const scope = await getScope(user);
  const [projects, canManage] = await Promise.all([getProjects(scope), canManageProjects(user)]);

  return <ProjectList projects={projects} canManage={canManage} isScoped={Boolean(scope)} today={getToday()} />;
}
