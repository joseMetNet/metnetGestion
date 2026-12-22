import { getDictionary } from "@/i18n/server";
import { validateCompany } from "@/lib/finance";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { assertCanDelete } from "@/lib/server/deletion";
import { deleteCompany, updateCompany } from "@/lib/server/finance";

export function PATCH(request: Request, { params }: RouteContext<"/api/finance/companies/[id]">) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async () => {
    const companyId = await parsePositiveInt((await params).id, "id");
    const result = validateCompany(await request.json().catch(() => null), (await getDictionary()).validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    return updateCompany(companyId, result.data);
  });
}

export function DELETE(_request: Request, { params }: RouteContext<"/api/finance/companies/[id]">) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async (user) => {
    await assertCanDelete(user);
    const id = await parsePositiveInt((await params).id, "id");
    await deleteCompany(id, user.userId);
    return { id };
  });
}
