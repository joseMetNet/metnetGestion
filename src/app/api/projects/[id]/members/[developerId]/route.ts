import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { assertProjectManager } from "@/lib/server/project-access";
import { removeProjectMember, replaceProjectMember } from "@/lib/server/projects";

type Context = RouteContext<"/api/projects/[id]/members/[developerId]">;

async function readIds({ params }: Context) {
  const { id, developerId } = await params;
  return {
    projectId: await parsePositiveInt(id, "id"),
    developerId: await parsePositiveInt(developerId, "developerId"),
  };
}

export function DELETE(_request: Request, context: Context) {
  return respond({ module: "Projects", level: ACCESS_EDIT }, async (user) => {
    await assertProjectManager(user);
    const { projectId, developerId } = await readIds(context);
    await removeProjectMember(projectId, developerId);
    return { projectId, developerId };
  });
}

export function PUT(request: Request, context: Context) {
  return respond({ module: "Projects", level: ACCESS_EDIT }, async (user) => {
    await assertProjectManager(user);
    const { projectId, developerId } = await readIds(context);
    const body: { developerId?: unknown } | null = await request.json().catch(() => null);
    if (!Number.isInteger(body?.developerId)) throw new ApiError(400, (await getDictionary()).api.invalidJson);
    const newDeveloperId = await parsePositiveInt(String(body?.developerId), "developerId");
    return replaceProjectMember(projectId, developerId, newDeveloperId);
  });
}
