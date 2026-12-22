import "server-only";
import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { isTaskStatus, type BoardTask, type TaskActivity } from "@/lib/task-activity";
import type { TaskPriority, TaskStatus, User } from "@/types";
import { ApiError } from "./api";
import { getPool, sql } from "./db";
import { getToday } from "./env";
import { getScope, type Scope } from "./scope";

interface BoardRow {
  taskId: number;
  title: string;
  description: string;
  assigneeId: number;
  assigneeName: string;
  projectId: number;
  projectName: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedComplexity: number;
  dueDate: string;
  completionDate: string | null;
  createdAt: Date;
  noteCount: number;
}

const SELECT_BOARD = `
  SELECT
    t.TaskId AS taskId,
    t.Title AS title,
    t.Description AS description,
    t.AssigneeId AS assigneeId,
    CONCAT(d.FirstName, N' ', d.LastName) AS assigneeName,
    p.ProjectId AS projectId,
    p.Name AS projectName,
    t.Status AS status,
    t.Priority AS priority,
    t.EstimatedComplexity AS estimatedComplexity,
    CONVERT(CHAR(10), t.DueDate, 23) AS dueDate,
    CONVERT(CHAR(10), t.CompletionDate, 23) AS completionDate,
    t.CreatedAt AS createdAt,
    (SELECT COUNT(*) FROM dbo.TaskActivity AS a WHERE a.TaskId = t.TaskId AND a.Body IS NOT NULL) AS noteCount
  FROM dbo.Tasks AS t
  INNER JOIN dbo.Developers AS d ON d.DeveloperId = t.AssigneeId
  INNER JOIN dbo.Projects AS p ON p.ProjectId = t.ProjectId
  WHERE t.DeletedAt IS NULL AND p.DeletedAt IS NULL
`;

function canWork(user: User, scope: Scope | null, assigneeId: number): boolean {
  return scope ? scope.developerId === assigneeId : canAccess(user.permissions, "Projects", ACCESS_EDIT);
}

function toBoardTask(row: BoardRow, user: User, scope: Scope | null, today: string): BoardTask {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    isOverdue: row.status !== "Completed" && row.dueDate < today,
    canWork: canWork(user, scope, row.assigneeId),
  };
}

export async function getBoardTasks(user: User): Promise<BoardTask[]> {
  const scope = await getScope(user);
  const pool = await getPool();
  const request = pool.request();
  let statement = SELECT_BOARD;
  if (scope) {
    request.input("developerId", sql.Int, scope.developerId);
    statement += " AND t.AssigneeId = @developerId";
  }
  statement += " ORDER BY t.DueDate, t.TaskId";
  const result = await request.query<BoardRow>(statement);
  const today = getToday();
  return result.recordset.map((row) => toBoardTask(row, user, scope, today));
}

export async function getBoardTask(user: User, taskId: number): Promise<BoardTask> {
  const scope = await getScope(user);
  const pool = await getPool();
  const result = await pool.request().input("taskId", sql.Int, taskId).query<BoardRow>(`${SELECT_BOARD} AND t.TaskId = @taskId`);
  const row = result.recordset[0];
  if (!row || (scope && row.assigneeId !== scope.developerId)) throw new ApiError(404, (await getDictionary()).api.taskNotFound);
  return toBoardTask(row, user, scope, getToday());
}

async function getWorkableTask(user: User, taskId: number): Promise<BoardTask> {
  const task = await getBoardTask(user, taskId);
  if (!task.canWork) throw new ApiError(403, (await getDictionary()).api.forbidden);
  return task;
}

export async function getTaskActivity(user: User, taskId: number): Promise<TaskActivity[]> {
  await getBoardTask(user, taskId);
  const pool = await getPool();
  const result = await pool
    .request()
    .input("taskId", sql.Int, taskId)
    .query<{
      activityId: number;
      kind: "Comment" | "StatusChange";
      body: string | null;
      fromStatus: string | null;
      toStatus: string | null;
      authorName: string | null;
      userId: number | null;
      createdAt: Date;
    }>(`
      SELECT a.ActivityId AS activityId, a.Kind AS kind, a.Body AS body, a.FromStatus AS fromStatus, a.ToStatus AS toStatus,
        CASE WHEN u.UserId IS NULL THEN NULL ELSE CONCAT(u.FirstName, N' ', u.LastName) END AS authorName,
        a.UserId AS userId, a.CreatedAt AS createdAt
      FROM dbo.TaskActivity AS a
      LEFT JOIN dbo.Users AS u ON u.UserId = a.UserId
      WHERE a.TaskId = @taskId
      ORDER BY a.CreatedAt, a.ActivityId
    `);
  return result.recordset.map((row) => ({
    activityId: row.activityId,
    kind: row.kind,
    body: row.body,
    fromStatus: isTaskStatus(row.fromStatus) ? row.fromStatus : null,
    toStatus: isTaskStatus(row.toStatus) ? row.toStatus : null,
    authorName: row.authorName,
    isMine: row.userId === user.userId,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function setTaskStatus(user: User, taskId: number, status: TaskStatus, note: string | null): Promise<BoardTask> {
  const task = await getWorkableTask(user, taskId);
  if (task.status === status) throw new ApiError(409, (await getDictionary()).api.statusUnchanged);

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const updated = await new sql.Request(transaction)
      .input("taskId", sql.Int, taskId)
      .input("from", sql.VarChar(20), task.status)
      .input("to", sql.VarChar(20), status)
      .input("today", sql.Date, getToday())
      .query(`
        UPDATE dbo.Tasks
        SET Status = @to,
          CompletionDate = CASE WHEN @to = 'Completed' THEN @today END,
          UpdatedAt = SYSUTCDATETIME()
        WHERE TaskId = @taskId AND Status = @from AND DeletedAt IS NULL
      `);
    if (updated.rowsAffected[0] === 0) throw new ApiError(409, (await getDictionary()).api.taskChanged);
    await new sql.Request(transaction)
      .input("taskId", sql.Int, taskId)
      .input("userId", sql.Int, user.userId)
      .input("body", sql.NVarChar(1000), note)
      .input("from", sql.VarChar(20), task.status)
      .input("to", sql.VarChar(20), status)
      .query(`
        INSERT INTO dbo.TaskActivity (TaskId, UserId, Kind, Body, FromStatus, ToStatus)
        VALUES (@taskId, @userId, 'StatusChange', @body, @from, @to)
      `);
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
  return getBoardTask(user, taskId);
}

export async function addTaskNote(user: User, taskId: number, body: string): Promise<void> {
  await getWorkableTask(user, taskId);
  const pool = await getPool();
  await pool
    .request()
    .input("taskId", sql.Int, taskId)
    .input("userId", sql.Int, user.userId)
    .input("body", sql.NVarChar(1000), body)
    .query("INSERT INTO dbo.TaskActivity (TaskId, UserId, Kind, Body) VALUES (@taskId, @userId, 'Comment', @body)");
}
