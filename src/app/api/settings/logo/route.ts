import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, respond } from "@/lib/server/api";
import { getLogo, saveLogo } from "@/lib/server/settings";
import { detectLogoType, LOGO_MAX_BYTES } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const logo = await getLogo().catch((error: unknown) => {
    console.error(error);
    return null;
  });
  if (!logo) return new Response(null, { status: 404 });

  const isVersioned = new URL(request.url).searchParams.has("v");
  return new Response(new Uint8Array(logo.data), {
    headers: {
      "Content-Type": logo.contentType,
      "Content-Length": String(logo.data.length),
      "Cache-Control": isVersioned ? "public, max-age=31536000, immutable" : "no-cache",
      "Content-Security-Policy": "default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function PUT(request: Request) {
  return respond({ module: "Settings", level: ACCESS_EDIT }, async (user) => {
    const t = await getDictionary();
    const form = await request.formData().catch(() => null);
    const file = form?.get("logo");
    if (!(file instanceof File) || file.size === 0) throw new ApiError(400, t.validation.logoRequired);
    if (file.size > LOGO_MAX_BYTES) throw new ApiError(400, t.validation.logoTooLarge(LOGO_MAX_BYTES / 1024));

    const data = Buffer.from(await file.arrayBuffer());
    const contentType = detectLogoType(data);
    if (!contentType) throw new ApiError(400, t.validation.logoType);

    await saveLogo(data, contentType, user.userId);
    return { contentType, size: data.length };
  });
}

export function DELETE() {
  return respond({ module: "Settings", level: ACCESS_EDIT }, async (user) => {
    await saveLogo(null, null, user.userId);
    return { removed: true };
  });
}
