import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { validateRole } from "@/lib/roles";
import { ApiError, respond } from "@/lib/server/api";
import { createRole, getRoles } from "@/lib/server/roles";

export function GET() {
  return respond({ module: "Team" }, () => getRoles());
}

export function POST(request: Request) {
  return respond(
    { module: "Team", level: ACCESS_EDIT },
    async (user) => {
      const t = await getDictionary();
      const body: unknown = await request.json().catch(() => {
        throw new ApiError(400, t.api.invalidJson);
      });
      const result = validateRole(body, t.validation);
      if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
      return createRole(user, result.data);
    },
    201,
  );
}
