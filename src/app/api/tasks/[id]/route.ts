import { ACCESS_EDIT } from "@/lib/permissions";
import { parsePositiveInt, respond } from "@/lib/server/api";
import { assertCanDelete } from "@/lib/server/deletion";
import { deleteTask } from "@/lib/server/tasks";

export function DELETE(_request: Request, { params }: RouteContext<"/api/tasks/[id]">) {
  return respond({ module: "Projects", level: ACCESS_EDIT }, async (user) => {
    await assertCanDelete(user);
    const taskId = await parsePositiveInt((await params).id, "id");
    await deleteTask(user, taskId);
    return { taskId };
  });
}
