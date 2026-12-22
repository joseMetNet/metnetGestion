import "server-only";
import { getDictionary } from "@/i18n/server";
import { INCIDENT_MAX_IMAGES } from "@/lib/incident-validation";
import type { ImageContentType } from "@/lib/images";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import type { Incident, IncidentDetail, IncidentImage, IncidentInput, IncidentStatus, User } from "@/types";
import { ApiError } from "./api";
import { getPool, sql } from "./db";
import { assertCanDelete } from "./deletion";
import { getProjectOptions } from "./projects";
import { getScope } from "./scope";

export interface UploadedImage {
  fileName: string;
  contentType: ImageContentType;
  data: Buffer;
}

interface IncidentRow extends Omit<Incident, "createdAt" | "updatedAt" | "resolvedAt"> {
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
}

const INCIDENT_COLUMNS = `
  i.IncidentId AS incidentId,
  i.Title AS title,
  i.Description AS description,
  i.Status AS status,
  i.Priority AS priority,
  i.ProjectId AS projectId,
  p.Name AS projectName,
  i.CreatedBy AS createdBy,
  CONCAT(u.FirstName, N' ', u.LastName) AS createdByName,
  i.CreatedAt AS createdAt,
  i.UpdatedAt AS updatedAt,
  i.ResolvedAt AS resolvedAt,
  (SELECT COUNT(*) FROM dbo.MarketingIncidentImages AS img
    WHERE img.IncidentId = i.IncidentId AND img.DeletedAt IS NULL) AS imageCount,
  (SELECT MIN(img.ImageId) FROM dbo.MarketingIncidentImages AS img
    WHERE img.IncidentId = i.IncidentId AND img.DeletedAt IS NULL) AS coverImageId
`;

const INCIDENT_FROM = `
  FROM dbo.MarketingIncidents AS i
  INNER JOIN dbo.Users AS u ON u.UserId = i.CreatedBy
  LEFT JOIN dbo.Projects AS p ON p.ProjectId = i.ProjectId
`;

function toIncident(row: IncidentRow): Incident {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  };
}

export async function canManageIncidents(user: User): Promise<boolean> {
  return canAccess(user.permissions, "Marketing", ACCESS_EDIT) && !(await getScope(user));
}

export async function canEditIncident(user: User, incident: Pick<Incident, "createdBy">): Promise<boolean> {
  if (!canAccess(user.permissions, "Marketing", ACCESS_EDIT)) return false;
  return incident.createdBy === user.userId || (await canManageIncidents(user));
}

export async function getIncidents(): Promise<Incident[]> {
  const pool = await getPool();
  const result = await pool.request().query<IncidentRow>(`
    SELECT ${INCIDENT_COLUMNS}
    ${INCIDENT_FROM}
    WHERE i.DeletedAt IS NULL
    ORDER BY CASE i.Status WHEN 'Open' THEN 0 WHEN 'InProgress' THEN 1 ELSE 2 END, i.CreatedAt DESC
  `);
  return result.recordset.map(toIncident);
}

export async function getIncident(incidentId: number): Promise<IncidentDetail | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("incidentId", sql.Int, incidentId)
    .query<IncidentRow>(`SELECT ${INCIDENT_COLUMNS} ${INCIDENT_FROM} WHERE i.IncidentId = @incidentId AND i.DeletedAt IS NULL`);
  const row = result.recordset[0];
  if (!row) return null;

  const images = await pool
    .request()
    .input("incidentId", sql.Int, incidentId)
    .query<Omit<IncidentImage, "uploadedAt"> & { uploadedAt: Date }>(`
      SELECT ImageId AS imageId, FileName AS fileName, SizeBytes AS sizeBytes, UploadedAt AS uploadedAt
      FROM dbo.MarketingIncidentImages
      WHERE IncidentId = @incidentId AND DeletedAt IS NULL
      ORDER BY ImageId
    `);

  return {
    ...toIncident(row),
    images: images.recordset.map((image) => ({ ...image, uploadedAt: image.uploadedAt.toISOString() })),
  };
}

async function requireIncident(incidentId: number): Promise<IncidentDetail> {
  const incident = await getIncident(incidentId);
  if (!incident) throw new ApiError(404, (await getDictionary()).api.incidentNotFound(incidentId));
  return incident;
}

async function requireEditableIncident(user: User, incidentId: number): Promise<IncidentDetail> {
  const incident = await requireIncident(incidentId);
  if (!(await canEditIncident(user, incident))) throw new ApiError(403, (await getDictionary()).api.incidentNotEditable);
  return incident;
}

async function assertProjectVisible(user: User, projectId: number | null): Promise<void> {
  if (projectId === null) return;
  const options = await getProjectOptions(user);
  if (!options.some((project) => project.projectId === projectId)) {
    const t = await getDictionary();
    throw new ApiError(400, t.validation.projectInvalid, { projectId: t.validation.projectInvalid });
  }
}

async function assertImageLimit(existing: number, adding: number): Promise<void> {
  if (existing + adding > INCIDENT_MAX_IMAGES) {
    const message = (await getDictionary()).validation.imagesLimit(INCIDENT_MAX_IMAGES);
    throw new ApiError(400, message, { images: message });
  }
}

async function insertImages(transaction: sql.Transaction, incidentId: number, images: UploadedImage[], userId: number) {
  for (const image of images) {
    await new sql.Request(transaction)
      .input("incidentId", sql.Int, incidentId)
      .input("fileName", sql.NVarChar(255), image.fileName.slice(0, 255))
      .input("contentType", sql.VarChar(30), image.contentType)
      .input("sizeBytes", sql.Int, image.data.length)
      .input("data", sql.VarBinary(sql.MAX), image.data)
      .input("userId", sql.Int, userId)
      .query(`
        INSERT INTO dbo.MarketingIncidentImages (IncidentId, FileName, ContentType, SizeBytes, Data, UploadedBy)
        VALUES (@incidentId, @fileName, @contentType, @sizeBytes, @data, @userId)
      `);
  }
}

async function inTransaction<T>(work: (transaction: sql.Transaction) => Promise<T>): Promise<T> {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const result = await work(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function createIncident(user: User, input: IncidentInput, images: UploadedImage[]): Promise<{ incidentId: number }> {
  await assertProjectVisible(user, input.projectId);
  await assertImageLimit(0, images.length);

  return inTransaction(async (transaction) => {
    const created = await new sql.Request(transaction)
      .input("title", sql.NVarChar(150), input.title)
      .input("description", sql.NVarChar(2000), input.description)
      .input("priority", sql.VarChar(10), input.priority)
      .input("projectId", sql.Int, input.projectId)
      .input("userId", sql.Int, user.userId)
      .query<{ incidentId: number }>(`
        INSERT INTO dbo.MarketingIncidents (Title, Description, Priority, ProjectId, CreatedBy)
        OUTPUT INSERTED.IncidentId AS incidentId
        VALUES (@title, @description, @priority, @projectId, @userId)
      `);
    const incidentId = created.recordset[0].incidentId;
    await insertImages(transaction, incidentId, images, user.userId);
    return { incidentId };
  });
}

export async function updateIncident(user: User, incidentId: number, input: IncidentInput): Promise<void> {
  const incident = await requireEditableIncident(user, incidentId);
  if (input.projectId !== incident.projectId) await assertProjectVisible(user, input.projectId);

  const pool = await getPool();
  await pool
    .request()
    .input("incidentId", sql.Int, incidentId)
    .input("title", sql.NVarChar(150), input.title)
    .input("description", sql.NVarChar(2000), input.description)
    .input("priority", sql.VarChar(10), input.priority)
    .input("projectId", sql.Int, input.projectId)
    .query(`
      UPDATE dbo.MarketingIncidents
      SET Title = @title, Description = @description, Priority = @priority, ProjectId = @projectId,
          UpdatedAt = SYSUTCDATETIME()
      WHERE IncidentId = @incidentId
    `);
}

export async function setIncidentStatus(user: User, incidentId: number, status: IncidentStatus): Promise<void> {
  await requireEditableIncident(user, incidentId);
  const pool = await getPool();
  await pool
    .request()
    .input("incidentId", sql.Int, incidentId)
    .input("status", sql.VarChar(20), status)
    .query(`
      UPDATE dbo.MarketingIncidents
      SET ResolvedAt = CASE WHEN @status = 'Resolved' THEN COALESCE(ResolvedAt, SYSUTCDATETIME()) END,
          Status = @status,
          UpdatedAt = SYSUTCDATETIME()
      WHERE IncidentId = @incidentId
    `);
}

export async function deleteIncident(user: User, incidentId: number): Promise<void> {
  await assertCanDelete(user);
  await requireIncident(incidentId);
  const pool = await getPool();
  await pool
    .request()
    .input("incidentId", sql.Int, incidentId)
    .input("userId", sql.Int, user.userId)
    .query(`
      UPDATE dbo.MarketingIncidents
      SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId
      WHERE IncidentId = @incidentId AND DeletedAt IS NULL
    `);
}

export async function addIncidentImages(user: User, incidentId: number, images: UploadedImage[]): Promise<{ added: number }> {
  const incident = await requireEditableIncident(user, incidentId);
  await assertImageLimit(incident.images.length, images.length);

  await inTransaction(async (transaction) => {
    await insertImages(transaction, incidentId, images, user.userId);
    await new sql.Request(transaction)
      .input("incidentId", sql.Int, incidentId)
      .query("UPDATE dbo.MarketingIncidents SET UpdatedAt = SYSUTCDATETIME() WHERE IncidentId = @incidentId");
  });
  return { added: images.length };
}

export async function deleteIncidentImage(user: User, incidentId: number, imageId: number): Promise<void> {
  await assertCanDelete(user);
  const incident = await requireIncident(incidentId);
  if (!incident.images.some((image) => image.imageId === imageId)) {
    throw new ApiError(404, (await getDictionary()).api.imageNotFound);
  }
  const pool = await getPool();
  await pool
    .request()
    .input("incidentId", sql.Int, incidentId)
    .input("imageId", sql.Int, imageId)
    .input("userId", sql.Int, user.userId)
    .query(`
      UPDATE dbo.MarketingIncidentImages
      SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @userId
      WHERE IncidentId = @incidentId AND ImageId = @imageId AND DeletedAt IS NULL;
      UPDATE dbo.MarketingIncidents SET UpdatedAt = SYSUTCDATETIME() WHERE IncidentId = @incidentId;
    `);
}

export async function getIncidentImage(
  incidentId: number,
  imageId: number,
): Promise<{ data: Buffer; contentType: string; fileName: string } | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("incidentId", sql.Int, incidentId)
    .input("imageId", sql.Int, imageId)
    .query<{ data: Buffer; contentType: string; fileName: string }>(`
      SELECT img.Data AS data, img.ContentType AS contentType, img.FileName AS fileName
      FROM dbo.MarketingIncidentImages AS img
      INNER JOIN dbo.MarketingIncidents AS i ON i.IncidentId = img.IncidentId AND i.DeletedAt IS NULL
      WHERE img.IncidentId = @incidentId AND img.ImageId = @imageId AND img.DeletedAt IS NULL
    `);
  return result.recordset[0] ?? null;
}
