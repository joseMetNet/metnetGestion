SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

DECLARE @tables TABLE (TableName SYSNAME PRIMARY KEY);
INSERT INTO @tables (TableName) VALUES
    (N'Projects'), (N'Tasks'), (N'Users'), (N'Developers'), (N'Roles'), (N'MarketingIncidents'),
    (N'MarketingIncidentImages'), (N'Companies'), (N'Contracts'), (N'BillingStatements'), (N'EmployeeProfiles'),
    (N'TaskAttachments');

DECLARE @tableName SYSNAME, @statement NVARCHAR(MAX);
DECLARE table_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT TableName FROM @tables;
OPEN table_cursor;
FETCH NEXT FROM table_cursor INTO @tableName;
WHILE @@FETCH_STATUS = 0
BEGIN
    IF COL_LENGTH(N'dbo.' + @tableName, N'DeletedAt') IS NULL
    BEGIN
        SET @statement = N'ALTER TABLE dbo.' + QUOTENAME(@tableName) + N' ADD DeletedAt DATETIME2(0) NULL, DeletedBy INT NULL '
            + N'CONSTRAINT ' + QUOTENAME(N'FK_' + @tableName + N'_DeletedBy') + N' REFERENCES dbo.Users (UserId);';
        EXEC sys.sp_executesql @statement;
    END;
    FETCH NEXT FROM table_cursor INTO @tableName;
END;
CLOSE table_cursor;
DEALLOCATE table_cursor;

IF COL_LENGTH(N'dbo.Roles', N'HasDeveloperProfile') IS NULL
    ALTER TABLE dbo.Roles ADD HasDeveloperProfile BIT NOT NULL CONSTRAINT DF_Roles_HasDeveloperProfile DEFAULT 0;
GO

IF OBJECT_ID(N'dbo.UQ_Users_Email', N'UQ') IS NOT NULL ALTER TABLE dbo.Users DROP CONSTRAINT UQ_Users_Email;
IF OBJECT_ID(N'dbo.UQ_Developers_Email', N'UQ') IS NOT NULL ALTER TABLE dbo.Developers DROP CONSTRAINT UQ_Developers_Email;
IF OBJECT_ID(N'dbo.UQ_Companies_Name', N'UQ') IS NOT NULL ALTER TABLE dbo.Companies DROP CONSTRAINT UQ_Companies_Name;

IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Companies') AND name = N'UX_Companies_TaxId'
           AND filter_definition NOT LIKE N'%DeletedAt%')
    DROP INDEX UX_Companies_TaxId ON dbo.Companies;
IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.EmployeeProfiles') AND name = N'UX_EmployeeProfiles_Document'
           AND (filter_definition IS NULL OR filter_definition NOT LIKE N'%DeletedAt%'))
    DROP INDEX UX_EmployeeProfiles_Document ON dbo.EmployeeProfiles;
IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Roles') AND name = N'UX_Roles_NameEn'
           AND (filter_definition IS NULL OR filter_definition NOT LIKE N'%DeletedAt%'))
    DROP INDEX UX_Roles_NameEn ON dbo.Roles;
IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Roles') AND name = N'UX_Roles_NameEs'
           AND (filter_definition IS NULL OR filter_definition NOT LIKE N'%DeletedAt%'))
    DROP INDEX UX_Roles_NameEs ON dbo.Roles;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'UX_Users_Email')
    CREATE UNIQUE INDEX UX_Users_Email ON dbo.Users (Email) WHERE DeletedAt IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Developers') AND name = N'UX_Developers_Email')
    CREATE UNIQUE INDEX UX_Developers_Email ON dbo.Developers (Email) WHERE DeletedAt IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Companies') AND name = N'UX_Companies_Name')
    CREATE UNIQUE INDEX UX_Companies_Name ON dbo.Companies (Name) WHERE DeletedAt IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Companies') AND name = N'UX_Companies_TaxId')
    CREATE UNIQUE INDEX UX_Companies_TaxId ON dbo.Companies (TaxId) WHERE TaxId IS NOT NULL AND DeletedAt IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.EmployeeProfiles') AND name = N'UX_EmployeeProfiles_Document')
    CREATE UNIQUE INDEX UX_EmployeeProfiles_Document ON dbo.EmployeeProfiles (DocumentType, DocumentNumber) WHERE DeletedAt IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Roles') AND name = N'UX_Roles_NameEn')
    CREATE UNIQUE INDEX UX_Roles_NameEn ON dbo.Roles (NameEn) WHERE DeletedAt IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Roles') AND name = N'UX_Roles_NameEs')
    CREATE UNIQUE INDEX UX_Roles_NameEs ON dbo.Roles (NameEs) WHERE DeletedAt IS NULL;
GO

BEGIN TRANSACTION;

UPDATE dbo.Roles SET HasDeveloperProfile = 1 WHERE RoleCode = 'OperationsAdmin' AND HasDeveloperProfile = 0;

INSERT INTO dbo.Developers (FirstName, LastName, Email, IsActive, UserId)
SELECT u.FirstName, u.LastName, LEFT(u.Email, 100), u.IsActive, u.UserId
FROM dbo.Users AS u
INNER JOIN dbo.Roles AS r ON r.RoleCode = u.RoleCode
WHERE r.HasDeveloperProfile = 1
  AND u.DeletedAt IS NULL
  AND NOT EXISTS (SELECT 1 FROM dbo.Developers AS d WHERE d.UserId = u.UserId)
  AND NOT EXISTS (SELECT 1 FROM dbo.Developers AS d WHERE d.Email = LEFT(u.Email, 100) AND d.DeletedAt IS NULL);

COMMIT TRANSACTION;
GO

CREATE OR ALTER PROCEDURE dbo.GetDeveloperWorkload
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        d.DeveloperId AS developerId,
        CONCAT(d.FirstName, N' ', d.LastName) AS developerName,
        COUNT(t.TaskId) AS openTasksCount,
        CAST(AVG(CAST(t.EstimatedComplexity AS DECIMAL(5, 2))) AS DECIMAL(5, 2)) AS averageEstimatedComplexity
    FROM dbo.Developers AS d
    LEFT JOIN dbo.Tasks AS t
        ON t.AssigneeId = d.DeveloperId
        AND t.Status <> 'Completed'
        AND t.DeletedAt IS NULL
    WHERE d.IsActive = 1 AND d.DeletedAt IS NULL
    GROUP BY d.DeveloperId, d.FirstName, d.LastName
    ORDER BY openTasksCount DESC, developerName;
END;
GO

CREATE OR ALTER PROCEDURE dbo.GetProjectHealth
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        p.ProjectId AS projectId,
        p.Name AS name,
        p.ClientName AS clientName,
        p.Status AS status,
        COUNT(t.TaskId) AS totalTasks,
        COUNT(CASE WHEN t.Status <> 'Completed' THEN 1 END) AS openTasks,
        COUNT(CASE WHEN t.Status = 'Completed' THEN 1 END) AS completedTasks
    FROM dbo.Projects AS p
    LEFT JOIN dbo.Tasks AS t ON t.ProjectId = p.ProjectId AND t.DeletedAt IS NULL
    WHERE p.DeletedAt IS NULL
    GROUP BY p.ProjectId, p.Name, p.ClientName, p.Status
    ORDER BY p.ProjectId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.GetDeveloperDelayRisk
    @Today DATE,
    @HighRiskDelayDays DECIMAL(9, 2) = 3
AS
BEGIN
    SET NOCOUNT ON;

    WITH TaskStats AS (
        SELECT
            d.DeveloperId,
            CONCAT(d.FirstName, N' ', d.LastName) AS DeveloperName,
            COUNT(CASE WHEN t.Status <> 'Completed' THEN 1 END) AS OpenTasksCount,
            COUNT(CASE WHEN t.Status <> 'Completed' AND t.DueDate < @Today THEN 1 END) AS OverdueTasksCount,
            MIN(CASE WHEN t.Status <> 'Completed' THEN t.DueDate END) AS NearestDueDate,
            MAX(CASE WHEN t.Status <> 'Completed' THEN t.DueDate END) AS LatestDueDate,
            CAST(COALESCE(AVG(
                CASE
                    WHEN t.Status <> 'Completed' THEN NULL
                    WHEN t.CompletionDate > t.DueDate
                        THEN CAST(DATEDIFF(DAY, t.DueDate, t.CompletionDate) AS DECIMAL(9, 2))
                    WHEN t.TaskId IS NOT NULL THEN 0
                END
            ), 0) AS DECIMAL(9, 2)) AS AvgDelayDays
        FROM dbo.Developers AS d
        LEFT JOIN dbo.Tasks AS t ON t.AssigneeId = d.DeveloperId AND t.DeletedAt IS NULL
        WHERE d.IsActive = 1 AND d.DeletedAt IS NULL
        GROUP BY d.DeveloperId, d.FirstName, d.LastName
    )
    SELECT
        DeveloperId AS developerId,
        DeveloperName AS developerName,
        OpenTasksCount AS openTasksCount,
        AvgDelayDays AS avgDelayDays,
        CONVERT(CHAR(10), NearestDueDate, 23) AS nearestDueDate,
        CONVERT(CHAR(10), LatestDueDate, 23) AS latestDueDate,
        CONVERT(CHAR(10), DATEADD(DAY, CAST(CEILING(AvgDelayDays) AS INT), LatestDueDate), 23) AS predictedCompletionDate,
        CASE
            WHEN OpenTasksCount > 0 AND (OverdueTasksCount > 0 OR AvgDelayDays >= @HighRiskDelayDays) THEN 1
            ELSE 0
        END AS highRiskFlag
    FROM TaskStats
    ORDER BY highRiskFlag DESC, avgDelayDays DESC, developerName;
END;
GO
