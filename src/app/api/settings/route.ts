import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, respond } from "@/lib/server/api";
import { getSettings, updateSettings } from "@/lib/server/settings";
import { validateSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "Settings" }, () => getSettings());
}

export function PUT(request: Request) {
  return respond({ module: "Settings", level: ACCESS_EDIT }, async (user) => {
    const t = await getDictionary();
    const body: unknown = await request.json().catch(() => null);
    const result = validateSettings(body, t.validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await updateSettings(result.data, user.userId);
    return result.data;
  });
}
