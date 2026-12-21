import { TaskBoard } from "@/components/task-board/TaskBoard";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { getTimeZone } from "@/lib/server/env";
import { getScope } from "@/lib/server/scope";
import { requireAccess } from "@/lib/server/session";
import { getBoardTasks } from "@/lib/server/task-board";

export const dynamic = "force-dynamic";

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const user = await requireAccess("Projects");
  const [tasks, scope, query] = await Promise.all([getBoardTasks(user), getScope(user), searchParams]);
  const requested = typeof query.task === "string" && /^\d+$/.test(query.task) ? Number(query.task) : null;

  return (
    <TaskBoard
      tasks={tasks}
      isScoped={Boolean(scope)}
      canWorkAny={Boolean(scope) || canAccess(user.permissions, "Projects", ACCESS_EDIT)}
      timeZone={getTimeZone()}
      initialTaskId={requested}
    />
  );
}
