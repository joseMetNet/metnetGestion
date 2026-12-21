import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, respond } from "@/lib/server/api";
import { getToday } from "@/lib/server/env";
import { getProject } from "@/lib/server/projects";
import { getScope } from "@/lib/server/scope";
import { createTask } from "@/lib/server/tasks";
import { validateCreateTask } from "@/lib/task-validation";

export function POST(request: Request) {
  return respond({ module: "Projects", level: ACCESS_EDIT }, async (user) => {
    const t = await getDictionary();
    const body: unknown = await request.json().catch(() => {
      throw new ApiError(400, t.api.invalidJson);
    });

    const result = validateCreateTask(body, getToday(), t.validation);
    if (!result.success) {
      throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
    }
    const scope = await getScope(user);
    if (scope && !(await getProject(result.data.projectId, scope))) throw new ApiError(403, t.api.forbidden);
    return createTask(result.data);
  }, 201);
}
