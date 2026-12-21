import type { NextRequest } from "next/server";
import { getDictionary } from "@/i18n/server";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { getProject } from "@/lib/server/projects";
import { getScope } from "@/lib/server/scope";
import { getProjectTasks } from "@/lib/server/tasks";
import { TASK_STATUSES } from "@/types";

const MAX_PAGE_SIZE = 200;

export function GET(request: NextRequest, { params }: RouteContext<"/api/projects/[id]/tasks">) {
  return respond({ module: "Projects" }, async (user) => {
    const projectId = await parsePositiveInt((await params).id, "id");
    const scope = await getScope(user);
    if (scope && !(await getProject(projectId, scope))) {
      throw new ApiError(404, (await getDictionary()).api.projectNotFound(projectId));
    }
    const search = request.nextUrl.searchParams;

    const statusParam = search.get("status");
    const status = TASK_STATUSES.find((item) => item === statusParam);
    if (statusParam && !status) {
      throw new ApiError(400, (await getDictionary()).validation.statusInvalid(TASK_STATUSES.join(", ")));
    }

    const assigneeId = search.get("assigneeId");
    return getProjectTasks(projectId, {
      status,
      assigneeId: scope ? scope.developerId : assigneeId ? await parsePositiveInt(assigneeId, "assigneeId") : undefined,
      pagination: {
        page: await parsePositiveInt(search.get("page") ?? "1", "page"),
        pageSize: await parsePositiveInt(search.get("pageSize") ?? "10", "pageSize", MAX_PAGE_SIZE),
      },
    });
  });
}
