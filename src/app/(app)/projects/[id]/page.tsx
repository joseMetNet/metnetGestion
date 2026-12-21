import { notFound } from "next/navigation";
import { ProjectTeam } from "@/components/projects/ProjectTeam";
import { ProjectTasks } from "@/components/project-tasks/ProjectTasks";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { getActiveDevelopers } from "@/lib/server/developers";
import { getTimeZone, getToday } from "@/lib/server/env";
import { getProject, getProjectMembers } from "@/lib/server/projects";
import { canManageProjects, getScope } from "@/lib/server/scope";
import { requireAccess } from "@/lib/server/session";
import { getProjectTasks } from "@/lib/server/tasks";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const user = await requireAccess("Projects");
  const { id } = await params;
  const projectId = /^\d+$/.test(id) ? Number(id) : 0;
  const scope = await getScope(user);
  const project = projectId ? await getProject(projectId, scope) : null;
  if (!project) notFound();

  const canManage = await canManageProjects(user);
  const [tasks, members, developers] = await Promise.all([
    getProjectTasks(project.projectId, { assigneeId: scope?.developerId }),
    getProjectMembers(project.projectId),
    canManage ? getActiveDevelopers() : Promise.resolve([]),
  ]);

  return (
    <ProjectTasks
      key={project.projectId}
      project={project}
      tasks={tasks}
      today={getToday()}
      timeZone={getTimeZone()}
      canManage={canManage}
      canCreateTasks={canAccess(user.permissions, "Projects", ACCESS_EDIT)}
      teamPanel={
        <ProjectTeam projectId={project.projectId} members={members} developers={developers} canManage={canManage} />
      }
    />
  );
}
