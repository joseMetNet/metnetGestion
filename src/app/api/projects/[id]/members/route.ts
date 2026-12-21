import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { assertProjectManager } from "@/lib/server/project-access";
import { addProjectMember } from "@/lib/server/projects";

export function POST(request: Request, { params }: RouteContext<"/api/projects/[id]/members">) {
  return respond(
    { module: "Projects", level: ACCESS_EDIT },
    async (user) => {
      await assertProjectManager(user);
      const projectId = await parsePositiveInt((await params).id, "id");
      const body: { developerId?: unknown } | null = await request.json().catch(() => null);
      if (!Number.isInteger(body?.developerId)) throw new ApiError(400, (await getDictionary()).api.invalidJson);
      const developerId = await parsePositiveInt(String(body?.developerId), "developerId");
      await addProjectMember(projectId, developerId);
      return { projectId, developerId };
    },
    201,
  );
}
