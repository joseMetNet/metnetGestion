import { getDictionary } from "@/i18n/server";
import { ApiError, respond } from "@/lib/server/api";
import { getDeveloperDelayRisk } from "@/lib/server/dashboard";
import { getScope } from "@/lib/server/scope";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "Dashboard" }, async (user) => {
    if (await getScope(user)) throw new ApiError(403, (await getDictionary()).api.forbidden);
    return getDeveloperDelayRisk();
  });
}
