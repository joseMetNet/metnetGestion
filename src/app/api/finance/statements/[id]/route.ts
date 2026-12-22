import { getDictionary } from "@/i18n/server";
import { validateStatementDetails } from "@/lib/finance";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { assertCanDelete } from "@/lib/server/deletion";
import { deleteStatement, updateStatement } from "@/lib/server/finance";

export function PATCH(request: Request, { params }: RouteContext<"/api/finance/statements/[id]">) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async () => {
    const statementId = await parsePositiveInt((await params).id, "id");
    const result = validateStatementDetails(await request.json().catch(() => null), (await getDictionary()).validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await updateStatement(statementId, result.data);
    return { statementId };
  });
}

export function DELETE(_request: Request, { params }: RouteContext<"/api/finance/statements/[id]">) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async (user) => {
    await assertCanDelete(user);
    const id = await parsePositiveInt((await params).id, "id");
    await deleteStatement(id, user.userId);
    return { id };
  });
}
