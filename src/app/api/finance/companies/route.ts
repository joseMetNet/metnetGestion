import { getDictionary } from "@/i18n/server";
import { validateCompany } from "@/lib/finance";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, respond } from "@/lib/server/api";
import { createCompany, getCompanies } from "@/lib/server/finance";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "Finance" }, () => getCompanies());
}

export function POST(request: Request) {
  return respond(
    { module: "Finance", level: ACCESS_EDIT },
    async () => {
      const result = validateCompany(await request.json().catch(() => null), (await getDictionary()).validation);
      if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
      return createCompany(result.data);
    },
    201,
  );
}
