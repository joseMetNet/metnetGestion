import { NewTaskForm } from "@/components/new-task-form/NewTaskForm";
import { ACCESS_EDIT } from "@/lib/permissions";
import { getActiveDevelopers } from "@/lib/server/developers";
import { getToday } from "@/lib/server/env";
import { getProjectMemberIds, getProjects } from "@/lib/server/projects";
import { getScope } from "@/lib/server/scope";
import { requireAccess } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function NewTaskPage({ searchParams }: PageProps<"/new-task">) {
  const user = await requireAccess("Projects", ACCESS_EDIT);
  const scope = await getScope(user);
  const [{ projectId }, projects, developers, memberIds] = await Promise.all([
    searchParams,
    getProjects(scope),
    getActiveDevelopers(),
    getProjectMemberIds(),
  ]);
  const initialProject = projects.find((project) => String(project.projectId) === projectId);

  return (
    <NewTaskForm
      projects={projects}
      developers={developers}
      memberIds={memberIds}
      initialProjectId={initialProject?.projectId}
      today={getToday()}
    />
  );
}
