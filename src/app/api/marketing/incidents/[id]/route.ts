import { getDictionary } from "@/i18n/server";
import { validateIncident } from "@/lib/incident-validation";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { deleteIncident, getIncident, updateIncident } from "@/lib/server/marketing";

export const dynamic = "force-dynamic";

export function GET(_request: Request, { params }: RouteContext<"/api/marketing/incidents/[id]">) {
  return respond({ module: "Marketing" }, async () => {
    const incidentId = await parsePositiveInt((await params).id, "id");
    const incident = await getIncident(incidentId);
    if (!incident) throw new ApiError(404, (await getDictionary()).api.incidentNotFound(incidentId));
    return incident;
  });
}

export function PATCH(request: Request, { params }: RouteContext<"/api/marketing/incidents/[id]">) {
  return respond({ module: "Marketing", level: ACCESS_EDIT }, async (user) => {
    const t = await getDictionary();
    const incidentId = await parsePositiveInt((await params).id, "id");
    const result = validateIncident(await request.json().catch(() => null), t.validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await updateIncident(user, incidentId, result.data);
    return { incidentId };
  });
}

export function DELETE(_request: Request, { params }: RouteContext<"/api/marketing/incidents/[id]">) {
  return respond({ module: "Marketing", level: ACCESS_EDIT }, async (user) => {
    const incidentId = await parsePositiveInt((await params).id, "id");
    await deleteIncident(user, incidentId);
    return { incidentId };
  });
}
