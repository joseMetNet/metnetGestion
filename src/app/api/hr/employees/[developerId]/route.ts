import { getDictionary } from "@/i18n/server";
import { validateEmployeeProfile } from "@/lib/hr";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { saveEmployeeProfile } from "@/lib/server/hr";

export function PUT(request: Request, { params }: RouteContext<"/api/hr/employees/[developerId]">) {
  return respond({ module: "HumanResources", level: ACCESS_EDIT }, async (user) => {
    const developerId = await parsePositiveInt((await params).developerId, "developerId");
    const result = validateEmployeeProfile(await request.json().catch(() => null), (await getDictionary()).validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await saveEmployeeProfile(developerId, result.data, user.userId);
    return { developerId };
  });
}
