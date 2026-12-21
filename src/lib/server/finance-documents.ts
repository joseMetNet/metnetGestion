import "server-only";
import { NextResponse } from "next/server";
import { getDictionary } from "@/i18n/server";
import { detectDocumentType, DOCUMENT_MAX_BYTES } from "@/lib/finance";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "./api";
import { getDocument, saveDocument, type DocumentOwner } from "./finance";
import { getCurrentUser } from "./session";
import { readForm } from "./uploads";

export async function serveDocument(owner: DocumentOwner, rawId: string): Promise<Response> {
  const user = await getCurrentUser();
  const t = await getDictionary();
  if (!user) return NextResponse.json({ error: t.api.authRequired }, { status: 401 });
  if (!canAccess(user.permissions, "Finance")) return NextResponse.json({ error: t.api.forbidden }, { status: 403 });

  const document = /^\d{1,9}$/.test(rawId) ? await getDocument(owner, Number(rawId)) : null;
  if (!document) return NextResponse.json({ error: t.api.documentNotFound }, { status: 404 });

  return new Response(new Uint8Array(document.data), {
    headers: {
      "Content-Type": document.type,
      "Content-Length": String(document.data.length),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(document.name)}`,
      "Cache-Control": "private, no-cache",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function uploadDocument(owner: DocumentOwner, request: Request, rawId: string) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async () => {
    const t = await getDictionary();
    const id = await parsePositiveInt(rawId, "id");
    const file = (await readForm(request)).get("document");
    if (!(file instanceof File) || file.size === 0) throw new ApiError(400, t.validation.documentRequired);
    if (file.size > DOCUMENT_MAX_BYTES) throw new ApiError(400, t.validation.documentTooLarge(DOCUMENT_MAX_BYTES / 1024 / 1024));

    const data = Buffer.from(await file.arrayBuffer());
    const type = detectDocumentType(data);
    if (!type) throw new ApiError(400, t.validation.documentType);
    await saveDocument(owner, id, { name: file.name || "document", type, data });
    return { name: file.name, type };
  });
}

export function removeDocument(owner: DocumentOwner, rawId: string) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async () => {
    await saveDocument(owner, await parsePositiveInt(rawId, "id"), null);
    return { removed: true };
  });
}
