import { NextResponse } from "next/server";
import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { parsePositiveInt, respond } from "@/lib/server/api";
import { deleteIncidentImage, getIncidentImage } from "@/lib/server/marketing";
import { getCurrentUser } from "@/lib/server/session";

type Context = RouteContext<"/api/marketing/incidents/[id]/images/[imageId]">;

export async function GET(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  const t = await getDictionary();
  if (!user) return NextResponse.json({ error: t.api.authRequired }, { status: 401 });
  if (!canAccess(user.permissions, "Marketing")) return NextResponse.json({ error: t.api.forbidden }, { status: 403 });

  const { id, imageId } = await params;
  const image = /^\d{1,9}$/.test(id) && /^\d{1,9}$/.test(imageId) ? await getIncidentImage(Number(id), Number(imageId)) : null;
  if (!image) return NextResponse.json({ error: t.api.imageNotFound }, { status: 404 });

  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.contentType,
      "Content-Length": String(image.data.length),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(image.fileName)}`,
      "Cache-Control": "private, max-age=86400, immutable",
      "Content-Security-Policy": "default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function DELETE(_request: Request, { params }: Context) {
  return respond({ module: "Marketing", level: ACCESS_EDIT }, async (user) => {
    const { id, imageId } = await params;
    const incidentId = await parsePositiveInt(id, "id");
    const parsedImageId = await parsePositiveInt(imageId, "imageId");
    await deleteIncidentImage(user, incidentId, parsedImageId);
    return { incidentId, imageId: parsedImageId };
  });
}
