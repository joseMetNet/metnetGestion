import { parsePositiveInt, respond } from "@/lib/server/api";
import { addTaskAttachments, listTaskAttachments, readAttachmentFiles } from "@/lib/server/task-attachments";
import { readForm } from "@/lib/server/uploads";

export function GET(_request: Request, { params }: RouteContext<"/api/tasks/[id]/attachments">) {
  return respond({ module: "Projects" }, async (user) => listTaskAttachments(user, await parsePositiveInt((await params).id, "id")));
}

export function POST(request: Request, { params }: RouteContext<"/api/tasks/[id]/attachments">) {
  return respond(
    { module: "Projects" },
    async (user) => {
      const taskId = await parsePositiveInt((await params).id, "id");
      const files = await readAttachmentFiles(await readForm(request));
      return addTaskAttachments(user, taskId, files);
    },
    201,
  );
}
