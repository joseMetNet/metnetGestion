import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { validateProject } from "@/lib/project-validation";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { assertProjectManager } from "@/lib/server/project-access";
import { assertCanDelete } from "@/lib/server/deletion";
import { deleteProject, updateProject } from "@/lib/server/projects";

export function PATCH(request: Request, { params }: RouteContext<"/api/projects/[id]">) {
  return respond({ module: "Projects", level: ACCESS_EDIT }, async (user) => {
    await assertProjectManager(user);
    const t = await getDictionary();
    const projectId = await parsePositiveInt((await params).id, "id");
    const body: unknown = await request.json().catch(() => null);
    const result = validateProject(body, t.validation);
    if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    await updateProject(projectId, result.data);
    return { projectId };
  });
}

export function DELETE(_request: Request, { params }: RouteContext<"/api/projects/[id]">) {
  return respond({ module: "Projects", level: ACCESS_EDIT }, async (user) => {
    await assertCanDelete(user);
    const projectId = await parsePositiveInt((await params).id, "id");
    await deleteProject(user, projectId);
    return { projectId };
  });
}
