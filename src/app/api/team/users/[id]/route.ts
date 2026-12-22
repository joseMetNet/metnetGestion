import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { isRoleCodeFormat } from "@/lib/roles";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { assertCanDelete } from "@/lib/server/deletion";
import { deleteUser, updateUser } from "@/lib/server/team";

export function PATCH(request: Request, { params }: RouteContext<"/api/team/users/[id]">) {
  return respond({ module: "Team", level: ACCESS_EDIT }, async (user) => {
    const t = await getDictionary();
    const userId = await parsePositiveInt((await params).id, "id");
    const body: { roleCode?: unknown; isActive?: unknown } | null = await request.json().catch(() => null);
    const roleCode = body?.roleCode;
    const isActive = body?.isActive;

    if (!body || (roleCode === undefined && isActive === undefined)) throw new ApiError(400, t.api.invalidJson);
    if (roleCode !== undefined && !isRoleCodeFormat(roleCode)) throw new ApiError(400, t.validation.roleRequired);
    if (isActive !== undefined && typeof isActive !== "boolean") throw new ApiError(400, t.api.invalidJson);

    await updateUser(user, userId, { roleCode, isActive });
    return { userId };
  });
}

export function DELETE(_request: Request, { params }: RouteContext<"/api/team/users/[id]">) {
  return respond({ module: "Team", level: ACCESS_EDIT }, async (user) => {
    await assertCanDelete(user);
    const userId = await parsePositiveInt((await params).id, "id");
    await deleteUser(user, userId);
    return { userId };
  });
}
