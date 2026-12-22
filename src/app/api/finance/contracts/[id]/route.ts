import { getDictionary } from "@/i18n/server";
import { validateContract } from "@/lib/finance";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { assertCanDelete } from "@/lib/server/deletion";
import { deleteContract, getContract, getStatements, updateContract } from "@/lib/server/finance";

export const dynamic = "force-dynamic";

export function GET(_request: Request, { params }: RouteContext<"/api/finance/contracts/[id]">) {
  return respond({ module: "Finance" }, async () => {
    const contractId = await parsePositiveInt((await params).id, "id");
    const contract = await getContract(contractId);
    if (!contract) throw new ApiError(404, (await getDictionary()).api.contractNotFound);
    return { ...contract, statements: await getStatements(contractId) };
  });
}

export function PATCH(request: Request, { params }: RouteContext<"/api/finance/contracts/[id]">) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async () => {
    const contractId = await parsePositiveInt((await params).id, "id");
    const result = validateContract(await request.json().catch(() => null), (await getDictionary()).validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await updateContract(contractId, result.data);
    return { contractId };
  });
}

export function DELETE(_request: Request, { params }: RouteContext<"/api/finance/contracts/[id]">) {
  return respond({ module: "Finance", level: ACCESS_EDIT }, async (user) => {
    await assertCanDelete(user);
    const id = await parsePositiveInt((await params).id, "id");
    await deleteContract(id, user.userId);
    return { id };
  });
}
