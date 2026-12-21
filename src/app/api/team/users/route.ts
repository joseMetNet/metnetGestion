import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, respond } from "@/lib/server/api";
import { createUser } from "@/lib/server/team";
import { validateNewUser } from "@/lib/team-validation";

export function POST(request: Request) {
  return respond(
    { module: "Team", level: ACCESS_EDIT },
    async (user) => {
      const t = await getDictionary();
      const body: unknown = await request.json().catch(() => {
        throw new ApiError(400, t.api.invalidJson);
      });
      const result = validateNewUser(body, t.validation);
      if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
      return createUser(user, result.data);
    },
    201,
  );
}
