import { getDictionary } from "@/i18n/server";
import { validateStatusChange } from "@/lib/task-activity";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { setTaskStatus } from "@/lib/server/task-board";

export function PUT(request: Request, { params }: RouteContext<"/api/tasks/[id]/status">) {
  return respond({ module: "Projects" }, async (user) => {
    const t = await getDictionary();
    const taskId = await parsePositiveInt((await params).id, "id");
    const body: unknown = await request.json().catch(() => {
      throw new ApiError(400, t.api.invalidJson);
    });
    const result = validateStatusChange(body, t.validation);
    if (!result.success) throw new ApiError(400, result.error);
    return setTaskStatus(user, taskId, result.data.status, result.data.note);
  });
}
