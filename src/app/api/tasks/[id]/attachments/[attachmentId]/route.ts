import { NextResponse } from "next/server";
import { getDictionary } from "@/i18n/server";
import { canAccess } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { getCurrentUser } from "@/lib/server/session";
import { deleteTaskAttachment, getTaskAttachmentFile } from "@/lib/server/task-attachments";
import { isInlineAttachment } from "@/lib/task-attachments";

type Context = RouteContext<"/api/tasks/[id]/attachments/[attachmentId]">;

export async function GET(_request: Request, { params }: Context) {
  const t = await getDictionary();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: t.api.authRequired }, { status: 401 });
  if (!canAccess(user.permissions, "Projects")) return NextResponse.json({ error: t.api.forbidden }, { status: 403 });

  const { id, attachmentId } = await params;
  if (!/^\d{1,9}$/.test(id) || !/^\d{1,9}$/.test(attachmentId)) {
    return NextResponse.json({ error: t.attachments.notFound }, { status: 404 });
  }
  try {
    const file = await getTaskAttachmentFile(user, Number(id), Number(attachmentId));
    if (!file) return NextResponse.json({ error: t.attachments.notFound }, { status: 404 });
    const disposition = isInlineAttachment(file.contentType) ? "inline" : "attachment";
    return new Response(new Uint8Array(file.data), {
      headers: {
        "Content-Type": file.contentType,
        "Content-Length": String(file.data.length),
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
        "Cache-Control": "private, no-cache",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}

export function DELETE(_request: Request, { params }: Context) {
  return respond({ module: "Projects" }, async (user) => {
    const { id, attachmentId } = await params;
    return deleteTaskAttachment(user, await parsePositiveInt(id, "id"), await parsePositiveInt(attachmentId, "attachmentId"));
  });
}
