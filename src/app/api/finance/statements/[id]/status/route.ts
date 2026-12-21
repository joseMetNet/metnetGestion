import { getDictionary } from "@/i18n/server";
import { validateStatementStatus } from "@/lib/finance";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { setStatementStatus } from "@/lib/server/finance";

export function PUT(request: Request, { params }: RouteContext<"/api/finance/statements/[id]/status">) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async () => {
    const statementId = await parsePositiveInt((await params).id, "id");
    const result = validateStatementStatus(await request.json().catch(() => null), (await getDictionary()).validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await setStatementStatus(statementId, result.data);
    return { statementId, status: result.data.status };
  });
}
