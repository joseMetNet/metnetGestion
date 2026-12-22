import "server-only";
import { getDictionary } from "@/i18n/server";
import { canAccess } from "@/lib/permissions";
import type { ProjectHealth, ProjectInput, ProjectMember, User } from "@/types";
import { ApiError } from "./api";
import { getPool, sql } from "./db";
import { getScope, type Scope } from "./scope";

const PROJECT_COLUMNS = `
  p.ProjectId AS projectId,
  p.Name AS name,
  p.ClientName AS clientName,
  p.Status AS status,
  CONVERT(CHAR(10), p.StartDate, 23) AS startDate,
  CONVERT(CHAR(10), p.EndDate, 23) AS endDate,
  (SELECT COUNT(*) FROM dbo.ProjectMembers AS m
    INNER JOIN dbo.Developers AS md ON md.DeveloperId = m.DeveloperId AND md.DeletedAt IS NULL
    WHERE m.ProjectId = p.ProjectId) AS memberCount,
  COUNT(t.TaskId) AS totalTasks,
  COUNT(CASE WHEN t.Status <> 'Completed' THEN 1 END) AS openTasks,
  COUNT(CASE WHEN t.Status = 'Completed' THEN 1 END) AS completedTasks
`;

const GROUP_COLUMNS = "p.ProjectId, p.Name, p.ClientName, p.Status, p.StartDate, p.EndDate";

const SCOPE_FILTER = `
  (EXISTS (SELECT 1 FROM dbo.ProjectMembers AS m WHERE m.ProjectId = p.ProjectId AND m.DeveloperId = @developerId)
   OR EXISTS (SELECT 1 FROM dbo.Tasks AS x WHERE x.ProjectId = p.ProjectId AND x.AssigneeId = @developerId AND x.DeletedAt IS NULL))
`;

async function queryProjects(scope: Scope | null, projectId?: number): Promise<ProjectHealth[]> {
  const pool = await getPool();
  const request = pool.request();
  const conditions: string[] = ["p.DeletedAt IS NULL"];
  let taskJoin = "t.ProjectId = p.ProjectId AND t.DeletedAt IS NULL";

  if (scope) {
    request.input("developerId", sql.Int, scope.developerId);
    taskJoin += " AND t.AssigneeId = @developerId";
    conditions.push(SCOPE_FILTER);
  }
  if (projectId) {
    request.input("projectId", sql.Int, projectId);
    conditions.push("p.ProjectId = @projectId");
  }

  const where = `WHERE ${conditions.join(" AND ")}`;
  const result = await request.query<ProjectHealth>(`
    SELECT ${PROJECT_COLUMNS}
    FROM dbo.Projects AS p
    LEFT JOIN dbo.Tasks AS t ON ${taskJoin}
    ${where}
    GROUP BY ${GROUP_COLUMNS}
    ORDER BY p.Name
  `);
  return result.recordset;
}

export function getProjects(scope: Scope | null = null): Promise<ProjectHealth[]> {
  return queryProjects(scope);
}

export async function getProject(projectId: number, scope: Scope | null = null): Promise<ProjectHealth | null> {
  return (await queryProjects(scope, projectId))[0] ?? null;
}

export async function getProjectMembers(projectId: number): Promise<ProjectMember[]> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("projectId", sql.Int, projectId)
    .query<Omit<ProjectMember, "otherProjects"> & { otherProjects: string | null }>(`
      SELECT
        d.DeveloperId AS developerId,
        CONCAT(d.FirstName, N' ', d.LastName) AS fullName,
        d.Email AS email,
        d.IsActive AS isActive,
        (SELECT COUNT(*) FROM dbo.Tasks AS t
          WHERE t.ProjectId = @projectId AND t.AssigneeId = d.DeveloperId AND t.Status <> 'Completed' AND t.DeletedAt IS NULL) AS openTasks,
        (SELECT STRING_AGG(o.Name, NCHAR(31)) FROM dbo.ProjectMembers AS om
          INNER JOIN dbo.Projects AS o ON o.ProjectId = om.ProjectId
          WHERE om.DeveloperId = d.DeveloperId AND om.ProjectId <> @projectId AND o.DeletedAt IS NULL) AS otherProjects
      FROM dbo.ProjectMembers AS m
      INNER JOIN dbo.Developers AS d ON d.DeveloperId = m.DeveloperId
      WHERE m.ProjectId = @projectId AND d.DeletedAt IS NULL
      ORDER BY fullName
    `);
  return result.recordset.map((row) => ({
    ...row,
    otherProjects: row.otherProjects ? row.otherProjects.split(String.fromCharCode(31)) : [],
  }));
}

export async function getProjectMemberIds(): Promise<Record<number, number[]>> {
  const pool = await getPool();
  const result = await pool
    .request()
    .query<{ projectId: number; developerId: number }>(
      `SELECT m.ProjectId AS projectId, m.DeveloperId AS developerId
        FROM dbo.ProjectMembers AS m
        INNER JOIN dbo.Developers AS d ON d.DeveloperId = m.DeveloperId AND d.DeletedAt IS NULL`,
    );
  const members: Record<number, number[]> = {};
  for (const { projectId, developerId } of result.recordset) (members[projectId] ??= []).push(developerId);
  return members;
}

export async function isProjectMember(projectId: number, developerId: number): Promise<boolean> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("projectId", sql.Int, projectId)
    .input("developerId", sql.Int, developerId)
    .query(`
      SELECT 1 AS found
      FROM dbo.ProjectMembers AS m
      INNER JOIN dbo.Developers AS d ON d.DeveloperId = m.DeveloperId AND d.DeletedAt IS NULL
      WHERE m.ProjectId = @projectId AND m.DeveloperId = @developerId
    `);
  return result.recordset.length > 0;
}

function bindProject(request: sql.Request, input: ProjectInput): sql.Request {
  return request
    .input("name", sql.NVarChar(100), input.name)
    .input("clientName", sql.NVarChar(100), input.clientName)
    .input("startDate", sql.Date, input.startDate)
    .input("endDate", sql.Date, input.endDate)
    .input("status", sql.VarChar(20), input.status);
}

export async function createProject(input: ProjectInput): Promise<{ projectId: number }> {
  const pool = await getPool();
  const result = await bindProject(pool.request(), input).query<{ projectId: number }>(`
    INSERT INTO dbo.Projects (Name, ClientName, StartDate, EndDate, Status)
    OUTPUT INSERTED.ProjectId AS projectId
    VALUES (@name, @clientName, @startDate, @endDate, @status)
  `);
  return result.recordset[0];
}

export async function updateProject(projectId: number, input: ProjectInput): Promise<void> {
  const pool = await getPool();
  const result = await bindProject(pool.request(), input).input("projectId", sql.Int, projectId).query(`
    UPDATE dbo.Projects
    SET Name = @name, ClientName = @clientName, StartDate = @startDate, EndDate = @endDate, Status = @status
    WHERE ProjectId = @projectId AND DeletedAt IS NULL
  `);
  if (result.rowsAffected[0] === 0) throw new ApiError(404, (await getDictionary()).api.projectNotFound(projectId));
}

async function assertProjectAndDeveloper(projectId: number, developerId: number): Promise<void> {
  const t = await getDictionary();
  const pool = await getPool();
  const result = await pool
    .request()
    .input("projectId", sql.Int, projectId)
    .input("developerId", sql.Int, developerId)
    .query<{ projectExists: number; developerExists: number }>(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Projects WHERE ProjectId = @projectId AND DeletedAt IS NULL) AS projectExists,
        (SELECT COUNT(*) FROM dbo.Developers WHERE DeveloperId = @developerId AND IsActive = 1 AND DeletedAt IS NULL) AS developerExists
    `);
  const { projectExists, developerExists } = result.recordset[0];
  if (!projectExists) throw new ApiError(404, t.api.projectNotFound(projectId));
  if (!developerExists) throw new ApiError(404, t.api.developerNotFound(developerId));
}

export async function addProjectMember(projectId: number, developerId: number): Promise<void> {
  await assertProjectAndDeveloper(projectId, developerId);
  if (await isProjectMember(projectId, developerId)) throw new ApiError(409, (await getDictionary()).api.alreadyMember);
  const pool = await getPool();
  await pool
    .request()
    .input("projectId", sql.Int, projectId)
    .input("developerId", sql.Int, developerId)
    .query("INSERT INTO dbo.ProjectMembers (ProjectId, DeveloperId) VALUES (@projectId, @developerId)");
}

export async function removeProjectMember(projectId: number, developerId: number): Promise<void> {
  const t = await getDictionary();
  const members = await getProjectMembers(projectId);
  const member = members.find((item) => item.developerId === developerId);
  if (!member) throw new ApiError(404, t.api.notMember);
  if (member.openTasks > 0) throw new ApiError(409, t.api.memberHasOpenTasks(member.openTasks));

  const pool = await getPool();
  await pool
    .request()
    .input("projectId", sql.Int, projectId)
    .input("developerId", sql.Int, developerId)
    .query("DELETE FROM dbo.ProjectMembers WHERE ProjectId = @projectId AND DeveloperId = @developerId");
}

export async function replaceProjectMember(
  projectId: number,
  currentDeveloperId: number,
  newDeveloperId: number,
): Promise<{ movedTasks: number }> {
  const t = await getDictionary();
  if (currentDeveloperId === newDeveloperId) throw new ApiError(400, t.api.sameDeveloper);
  await assertProjectAndDeveloper(projectId, newDeveloperId);
  if (!(await isProjectMember(projectId, currentDeveloperId))) throw new ApiError(404, t.api.notMember);

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const result = await new sql.Request(transaction)
      .input("projectId", sql.Int, projectId)
      .input("currentId", sql.Int, currentDeveloperId)
      .input("newId", sql.Int, newDeveloperId)
      .query<{ movedTasks: number }>(`
        IF NOT EXISTS (SELECT 1 FROM dbo.ProjectMembers WHERE ProjectId = @projectId AND DeveloperId = @newId)
          INSERT INTO dbo.ProjectMembers (ProjectId, DeveloperId) VALUES (@projectId, @newId);

        UPDATE dbo.Tasks
        SET AssigneeId = @newId
        WHERE ProjectId = @projectId AND AssigneeId = @currentId AND Status <> 'Completed' AND DeletedAt IS NULL;

        DECLARE @moved INT = @@ROWCOUNT;

        DELETE FROM dbo.ProjectMembers WHERE ProjectId = @projectId AND DeveloperId = @currentId;

        SELECT @moved AS movedTasks;
      `);
    await transaction.commit();
    return result.recordset[0];
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function getProjectOptions(user: User): Promise<{ projectId: number; name: string }[]> {
  if (!canAccess(user.permissions, "Projects")) return [];
  const projects = await getProjects(await getScope(user));
  return projects.map(({ projectId, name }) => ({ projectId, name }));
}

export async function deleteProject(actor: User, projectId: number): Promise<void> {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const result = await new sql.Request(transaction)
      .input("projectId", sql.Int, projectId)
      .input("actorId", sql.Int, actor.userId)
      .query(`
        UPDATE dbo.Projects
        SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @actorId
        WHERE ProjectId = @projectId AND DeletedAt IS NULL;

        DECLARE @deleted INT = @@ROWCOUNT;

        UPDATE dbo.Tasks
        SET DeletedAt = SYSUTCDATETIME(), DeletedBy = @actorId
        WHERE ProjectId = @projectId AND DeletedAt IS NULL AND @deleted > 0;
      `);
    if (result.rowsAffected[0] === 0) throw new ApiError(404, (await getDictionary()).api.projectNotFound(projectId));
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}
