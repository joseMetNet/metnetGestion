import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { validateProject } from "@/lib/project-validation";
import { ApiError, respond } from "@/lib/server/api";
import { assertProjectManager } from "@/lib/server/project-access";
import { createProject, getProjects } from "@/lib/server/projects";
import { getScope } from "@/lib/server/scope";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "Projects" }, async (user) => getProjects(await getScope(user)));
}

export function POST(request: Request) {
  return respond(
    { module: "Projects", level: ACCESS_EDIT },
    async (user) => {
      await assertProjectManager(user);
      const t = await getDictionary();
      const body: unknown = await request.json().catch(() => null);
      const result = validateProject(body, t.validation);
      if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
      return createProject(result.data);
    },
    201,
  );
}
