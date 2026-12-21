import { getDictionary } from "@/i18n/server";
import { validateNote } from "@/lib/task-activity";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { addTaskNote, getTaskActivity } from "@/lib/server/task-board";

export function GET(_request: Request, { params }: RouteContext<"/api/tasks/[id]/activity">) {
  return respond({ module: "Projects" }, async (user) => getTaskActivity(user, await parsePositiveInt((await params).id, "id")));
}

export function POST(request: Request, { params }: RouteContext<"/api/tasks/[id]/activity">) {
  return respond(
    { module: "Projects" },
    async (user) => {
      const t = await getDictionary();
      const taskId = await parsePositiveInt((await params).id, "id");
      const body: { body?: unknown } | null = await request.json().catch(() => {
        throw new ApiError(400, t.api.invalidJson);
      });
      const result = validateNote(body?.body, t.validation);
      if (!result.success) throw new ApiError(400, result.error, { body: result.error });
      await addTaskNote(user, taskId, result.data);
      return getTaskActivity(user, taskId);
    },
    201,
  );
}
