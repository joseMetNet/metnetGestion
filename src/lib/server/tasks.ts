import "server-only";
import type { CreateTaskInput, Task, TaskStatus, User } from "@/types";
import { getDictionary } from "@/i18n/server";
import { ApiError } from "./api";
import { getPool, sql } from "./db";
import { getToday } from "./env";
import { isProjectMember } from "./projects";

type TaskRow = Omit<Task, "createdAt"> & { createdAt: Date };

const SELECT_TASKS = `
  SELECT
    t.TaskId AS taskId,
    t.Title AS title,
    t.Description AS description,
    CONCAT(d.FirstName, N' ', d.LastName) AS assigneeName,
    t.Status AS status,
    t.Priority AS priority,
    t.EstimatedComplexity AS estimatedComplexity,
    CONVERT(CHAR(10), t.DueDate, 23) AS dueDate,
    CONVERT(CHAR(10), t.CompletionDate, 23) AS completionDate,
    t.CreatedAt AS createdAt
  FROM dbo.Tasks AS t
  INNER JOIN dbo.Developers AS d ON d.DeveloperId = t.AssigneeId
`;

function toTask(row: TaskRow): Task {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

interface TaskQuery {
  status?: TaskStatus;
  assigneeId?: number;
  /** Returns every task when omitted. */
  pagination?: { page: number; pageSize: number };
}

export async function getProjectTasks(projectId: number, query: TaskQuery = {}): Promise<Task[]> {
  const { status, assigneeId, pagination } = query;
  const pool = await getPool();
  const request = pool.request().input("projectId", sql.Int, projectId);

  let statement = `${SELECT_TASKS} WHERE t.ProjectId = @projectId AND t.DeletedAt IS NULL`;
  if (status) {
    request.input("status", sql.VarChar(20), status);
    statement += " AND t.Status = @status";
  }
  if (assigneeId) {
    request.input("assigneeId", sql.Int, assigneeId);
    statement += " AND t.AssigneeId = @assigneeId";
  }
  statement += " ORDER BY t.TaskId";
  if (pagination) {
    request.input("offset", sql.BigInt, (pagination.page - 1) * pagination.pageSize);
    request.input("pageSize", sql.Int, pagination.pageSize);
    statement += " OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY";
  }

  const result = await request.query<TaskRow>(statement);
  return result.recordset.map(toTask);
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  const pool = await getPool();

  const references = await pool
    .request()
    .input("projectId", sql.Int, input.projectId)
    .input("assigneeId", sql.Int, input.assigneeId)
    .query<{ projectExists: number; developerExists: number }>(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Projects WHERE ProjectId = @projectId AND DeletedAt IS NULL) AS projectExists,
        (SELECT COUNT(*) FROM dbo.Developers WHERE DeveloperId = @assigneeId AND IsActive = 1 AND DeletedAt IS NULL) AS developerExists
    `);
  const { projectExists, developerExists } = references.recordset[0];
  const t = await getDictionary();
  if (!projectExists) throw new ApiError(404, t.api.projectNotFound(input.projectId));
  if (!developerExists) throw new ApiError(404, t.api.developerNotFound(input.assigneeId));
  if (!(await isProjectMember(input.projectId, input.assigneeId))) {
    throw new ApiError(400, t.api.assigneeNotMember, { assigneeId: t.api.assigneeNotMember });
  }

  const created = await pool
    .request()
    .input("ProjectId", sql.Int, input.projectId)
    .input("AssigneeId", sql.Int, input.assigneeId)
    .input("Title", sql.NVarChar(100), input.title)
    .input("Description", sql.NVarChar(300), input.description)
    .input("Status", sql.VarChar(20), input.status)
    .input("Priority", sql.VarChar(20), input.priority)
    .input("EstimatedComplexity", sql.TinyInt, input.estimatedComplexity)
    .input("DueDate", sql.Date, input.dueDate)
    .input("Today", sql.Date, getToday())
    .execute<{ taskId: number }>("dbo.CreateTask");

  const result = await pool
    .request()
    .input("taskId", sql.Int, created.recordset[0].taskId)
    .query<TaskRow>(`${SELECT_TASKS} WHERE t.TaskId = @taskId`);
  return toTask(result.recordset[0]);
}

export async function deleteTask(actor: User, taskId: number): Promise<void> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("taskId", sql.Int, taskId)
    .input("actorId", sql.Int, actor.userId)
    .query(`
      UPDATE dbo.Tasks
      SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @actorId
      WHERE TaskId = @taskId AND DeletedAt IS NULL
    `);
  if (result.rowsAffected[0] === 0) throw new ApiError(404, (await getDictionary()).api.taskNotFound);
}
