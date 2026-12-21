import { getDictionary } from "@/i18n/server";
import { isIncidentStatus } from "@/lib/incident-validation";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { setIncidentStatus } from "@/lib/server/marketing";

export function PUT(request: Request, { params }: RouteContext<"/api/marketing/incidents/[id]/status">) {
  return respond({ module: "Marketing", level: ACCESS_EDIT }, async (user) => {
    const incidentId = await parsePositiveInt((await params).id, "id");
    const body: { status?: unknown } | null = await request.json().catch(() => null);
    if (!isIncidentStatus(body?.status)) throw new ApiError(400, (await getDictionary()).validation.incidentStatusInvalid);
    await setIncidentStatus(user, incidentId, body.status);
    return { incidentId, status: body.status };
  });
}
