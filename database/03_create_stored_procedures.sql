/*
  Creates or updates the stored procedures. Safe to run more than once.
  Run while connected to the NovaTeam database.

  @Today is supplied by the application so that "today" follows the business
  time zone (APP_TIME_ZONE) and not the clock of the database server.
*/
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Open tasks and average complexity for each active developer.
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
    WHERE d.IsActive = 1
    GROUP BY d.DeveloperId, d.FirstName, d.LastName
    ORDER BY openTasksCount DESC, developerName;
END;
GO

-- Total, open and completed tasks for each project.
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
    LEFT JOIN dbo.Tasks AS t ON t.ProjectId = p.ProjectId
    GROUP BY p.ProjectId, p.Name, p.ClientName, p.Status
    ORDER BY p.ProjectId;
END;
GO

/*
  Delay prediction for each active developer.
  - avgDelayDays: average days late across completed tasks (early counts as 0).
  - predictedCompletionDate: latest open due date plus the average delay, rounded up.
  - highRiskFlag: 1 when there are open tasks and either one is already overdue
    or the average delay reaches @HighRiskDelayDays.
*/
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
        LEFT JOIN dbo.Tasks AS t ON t.AssigneeId = d.DeveloperId
        WHERE d.IsActive = 1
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

-- Inserts a task and returns its generated values.
CREATE OR ALTER PROCEDURE dbo.CreateTask
    @ProjectId INT,
    @AssigneeId INT,
    @Title NVARCHAR(100),
    @Description NVARCHAR(300),
    @Status VARCHAR(20),
    @Priority VARCHAR(20),
    @EstimatedComplexity TINYINT,
    @DueDate DATE,
    @Today DATE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.Tasks (
        ProjectId, AssigneeId, Title, Description, Status, Priority,
        EstimatedComplexity, DueDate, CompletionDate
    )
    OUTPUT INSERTED.TaskId AS taskId
    VALUES (
        @ProjectId, @AssigneeId, @Title, @Description, @Status, @Priority,
        @EstimatedComplexity, @DueDate,
        CASE WHEN @Status = 'Completed' THEN @Today END
    );
END;
GO
