import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT, isAccessLevel, isModuleCode, type PermissionOverrides } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { setUserPermissions } from "@/lib/server/team";

export function PUT(request: Request, { params }: RouteContext<"/api/team/users/[id]/permissions">) {
  return respond({ module: "Team", level: ACCESS_EDIT }, async (user) => {
    const t = await getDictionary();
    const userId = await parsePositiveInt((await params).id, "id");
    const body: { overrides?: unknown } | null = await request.json().catch(() => null);
    const entries = body?.overrides && typeof body.overrides === "object" ? Object.entries(body.overrides) : null;
    if (!entries) throw new ApiError(400, t.api.invalidJson);

    const overrides: PermissionOverrides = {};
    for (const [moduleCode, level] of entries) {
      if (!isModuleCode(moduleCode) || !isAccessLevel(level)) throw new ApiError(400, t.api.invalidPermissions);
      overrides[moduleCode] = level;
    }
    await setUserPermissions(user, userId, overrides);
    return { userId };
  });
}
