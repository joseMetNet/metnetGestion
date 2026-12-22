import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { isRoleCodeFormat, validateRole } from "@/lib/roles";
import { ApiError, respond } from "@/lib/server/api";
import { assertCanDelete } from "@/lib/server/deletion";
import { deleteRole, updateRole } from "@/lib/server/roles";

async function parseRoleCode(params: Promise<{ code: string }>): Promise<string> {
  const { code } = await params;
  if (!isRoleCodeFormat(code)) throw new ApiError(404, (await getDictionary()).api.roleNotFound);
  return code;
}

export function PATCH(request: Request, { params }: RouteContext<"/api/team/roles/[code]">) {
  return respond({ module: "Team", level: ACCESS_EDIT }, async (user) => {
    const t = await getDictionary();
    const roleCode = await parseRoleCode(params);
    const body: unknown = await request.json().catch(() => {
      throw new ApiError(400, t.api.invalidJson);
    });
    const result = validateRole(body, t.validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await updateRole(user, roleCode, result.data);
    return { roleCode };
  });
}

export function DELETE(_request: Request, { params }: RouteContext<"/api/team/roles/[code]">) {
  return respond({ module: "Team", level: ACCESS_EDIT }, async (user) => {
    await assertCanDelete(user);
    const roleCode = await parseRoleCode(params);
    await deleteRole(user, roleCode);
    return { roleCode };
  });
}
