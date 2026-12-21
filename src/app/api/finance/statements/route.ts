import { getDictionary } from "@/i18n/server";
import { validateStatement } from "@/lib/finance";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, respond } from "@/lib/server/api";
import { createStatement, getStatements } from "@/lib/server/finance";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "Finance" }, () => getStatements());
}

export function POST(request: Request) {
  return respond(
    { module: "Finance", level: ACCESS_EDIT },
    async (user) => {
      const result = validateStatement(await request.json().catch(() => null), (await getDictionary()).validation);
      if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
      return createStatement(result.data, user.userId);
    },
    201,
  );
}
