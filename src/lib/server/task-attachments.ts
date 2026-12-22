import "server-only";
import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import {
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_MB,
  ATTACHMENT_NAME_MAX_LENGTH,
  ATTACHMENTS_PER_TASK,
  detectAttachmentType,
  type TaskAttachment,
  type TaskAttachmentList,
} from "@/lib/task-attachments";
import { canDeleteRecords } from "@/lib/roles";
import type { User } from "@/types";
import { ApiError } from "./api";
import { getPool, sql } from "./db";
import { getScope } from "./scope";

interface TaskAccess {
  canView: boolean;
  canAttach: boolean;
  canDelete: boolean;
}

interface UploadedFile {
  fileName: string;
  contentType: string;
  data: Buffer;
}

async function getTaskAccess(user: User, taskId: number): Promise<TaskAccess> {
  const scope = await getScope(user);
  const pool = await getPool();
  const result = await pool
    .request()
    .input("taskId", sql.Int, taskId)
    .input("developerId", sql.Int, scope?.developerId ?? null)
    .query<{ assigneeId: number; isMember: boolean }>(`
      SELECT t.AssigneeId AS assigneeId,
        CAST(CASE WHEN EXISTS (
          SELECT 1 FROM dbo.ProjectMembers AS m WHERE m.ProjectId = t.ProjectId AND m.DeveloperId = @developerId
        ) OR t.AssigneeId = @developerId THEN 1 ELSE 0 END AS BIT) AS isMember
      FROM dbo.Tasks AS t
      INNER JOIN dbo.Projects AS p ON p.ProjectId = t.ProjectId AND p.DeletedAt IS NULL
      WHERE t.TaskId = @taskId AND t.DeletedAt IS NULL
    `);
  const row = result.recordset[0];
  const canView = Boolean(row) && (!scope || row.isMember);
  if (!canView) throw new ApiError(404, (await getDictionary()).api.taskNotFound);
  const canEdit = canAccess(user.permissions, "Projects", ACCESS_EDIT);
  return {
    canView,
    canAttach: canEdit || (scope !== null && row.assigneeId === scope.developerId),
    canDelete: canDeleteRecords(user),
  };
}

async function assertCanAttach(user: User, taskId: number): Promise<void> {
  const access = await getTaskAccess(user, taskId);
  if (!access.canAttach) throw new ApiError(403, (await getDictionary()).api.forbidden);
}

export async function listTaskAttachments(user: User, taskId: number): Promise<TaskAttachmentList> {
  const access = await getTaskAccess(user, taskId);
  const pool = await getPool();
  const result = await pool
    .request()
    .input("taskId", sql.Int, taskId)
    .query<Omit<TaskAttachment, "canDelete" | "uploadedAt"> & { uploadedAt: Date }>(`
      SELECT a.AttachmentId AS attachmentId, a.FileName AS fileName, a.ContentType AS contentType, a.SizeBytes AS sizeBytes,
        CASE WHEN u.UserId IS NULL THEN NULL ELSE CONCAT(u.FirstName, N' ', u.LastName) END AS uploadedByName,
        a.UploadedAt AS uploadedAt
      FROM dbo.TaskAttachments AS a
      LEFT JOIN dbo.Users AS u ON u.UserId = a.UploadedBy
      WHERE a.TaskId = @taskId AND a.DeletedAt IS NULL
      ORDER BY a.AttachmentId
    `);
  return {
    canAttach: access.canAttach,
    attachments: result.recordset.map((row) => ({
      ...row,
      uploadedAt: row.uploadedAt.toISOString(),
      canDelete: access.canDelete,
    })),
  };
}

export async function readAttachmentFiles(form: FormData): Promise<UploadedFile[]> {
  const t = (await getDictionary()).attachments;
  const fail = (message: string): never => {
    throw new ApiError(400, message, { files: message });
  };
  const files = form.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
  if (files.length === 0) fail(t.required);
  if (files.length > ATTACHMENTS_PER_TASK) fail(t.limit(ATTACHMENTS_PER_TASK));

  const uploaded: UploadedFile[] = [];
  for (const file of files) {
    const fileName = (file.name || "file").slice(-ATTACHMENT_NAME_MAX_LENGTH);
    if (file.size > ATTACHMENT_MAX_BYTES) fail(t.tooLarge(fileName, ATTACHMENT_MAX_MB));
    const data = Buffer.from(await file.arrayBuffer());
    const contentType = detectAttachmentType(fileName, data);
    if (!contentType) fail(t.type(fileName));
    else uploaded.push({ fileName, contentType, data });
  }
  return uploaded;
}

export async function addTaskAttachments(user: User, taskId: number, files: UploadedFile[]): Promise<TaskAttachmentList> {
  await assertCanAttach(user, taskId);
  const t = (await getDictionary()).attachments;
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const existing = await new sql.Request(transaction)
      .input("taskId", sql.Int, taskId)
      .query<{ total: number }>("SELECT COUNT(*) AS total FROM dbo.TaskAttachments WITH (UPDLOCK, HOLDLOCK) WHERE TaskId = @taskId AND DeletedAt IS NULL");
    if (existing.recordset[0].total + files.length > ATTACHMENTS_PER_TASK) {
      throw new ApiError(400, t.limit(ATTACHMENTS_PER_TASK), { files: t.limit(ATTACHMENTS_PER_TASK) });
    }
    for (const file of files) {
      await new sql.Request(transaction)
        .input("taskId", sql.Int, taskId)
        .input("fileName", sql.NVarChar(ATTACHMENT_NAME_MAX_LENGTH), file.fileName)
        .input("contentType", sql.VarChar(100), file.contentType)
        .input("sizeBytes", sql.Int, file.data.length)
        .input("data", sql.VarBinary(sql.MAX), file.data)
        .input("userId", sql.Int, user.userId)
        .query(`
          INSERT INTO dbo.TaskAttachments (TaskId, FileName, ContentType, SizeBytes, Data, UploadedBy)
          VALUES (@taskId, @fileName, @contentType, @sizeBytes, @data, @userId)
        `);
    }
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
  return listTaskAttachments(user, taskId);
}

export async function getTaskAttachmentFile(
  user: User,
  taskId: number,
  attachmentId: number,
): Promise<{ fileName: string; contentType: string; data: Buffer } | null> {
  await getTaskAccess(user, taskId);
  const pool = await getPool();
  const result = await pool
    .request()
    .input("taskId", sql.Int, taskId)
    .input("attachmentId", sql.Int, attachmentId)
    .query<{ fileName: string; contentType: string; data: Buffer }>(`
      SELECT FileName AS fileName, ContentType AS contentType, Data AS data
      FROM dbo.TaskAttachments
      WHERE TaskId = @taskId AND AttachmentId = @attachmentId AND DeletedAt IS NULL
    `);
  return result.recordset[0] ?? null;
}

export async function deleteTaskAttachment(user: User, taskId: number, attachmentId: number): Promise<TaskAttachmentList> {
  const access = await getTaskAccess(user, taskId);
  if (!access.canDelete) throw new ApiError(403, (await getDictionary()).deletion.notAllowed);
  const pool = await getPool();
  const result = await pool
    .request()
    .input("taskId", sql.Int, taskId)
    .input("attachmentId", sql.Int, attachmentId)
    .input("userId", sql.Int, user.userId)
    .query(`
      UPDATE dbo.TaskAttachments
      SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId
      WHERE TaskId = @taskId AND AttachmentId = @attachmentId AND DeletedAt IS NULL
    `);
  if (result.rowsAffected[0] === 0) throw new ApiError(404, (await getDictionary()).attachments.notFound);
  return listTaskAttachments(user, taskId);
}
