/*
  Creates the tables. Run while connected to the NovaTeam database.
*/
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE TABLE dbo.Developers (
    DeveloperId INT IDENTITY(1, 1) NOT NULL,
    FirstName   NVARCHAR(100)      NOT NULL,
    LastName    NVARCHAR(100)      NOT NULL,
    Email       NVARCHAR(100)      NOT NULL,
    IsActive    BIT                NOT NULL CONSTRAINT DF_Developers_IsActive DEFAULT (1),
    CreatedAt   DATETIME2(0)       NOT NULL CONSTRAINT DF_Developers_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_Developers PRIMARY KEY CLUSTERED (DeveloperId),
    CONSTRAINT UQ_Developers_Email UNIQUE (Email)
);
GO

CREATE TABLE dbo.Projects (
    ProjectId  INT IDENTITY(1, 1) NOT NULL,
    Name       NVARCHAR(100)      NOT NULL,
    ClientName NVARCHAR(100)      NOT NULL,
    StartDate  DATE               NOT NULL,
    EndDate    DATE               NOT NULL,
    Status     VARCHAR(20)        NOT NULL CONSTRAINT DF_Projects_Status DEFAULT ('Planned'),

    CONSTRAINT PK_Projects PRIMARY KEY CLUSTERED (ProjectId),
    CONSTRAINT CK_Projects_Status CHECK (Status IN ('Planned', 'InProgress', 'Completed')),
    CONSTRAINT CK_Projects_Dates CHECK (EndDate >= StartDate)
);
GO

CREATE TABLE dbo.Tasks (
    TaskId              INT IDENTITY(1, 1) NOT NULL,
    ProjectId           INT                NOT NULL,
    AssigneeId          INT                NOT NULL,
    Title               NVARCHAR(100)      NOT NULL,
    Description         NVARCHAR(300)      NOT NULL,
    Status              VARCHAR(20)        NOT NULL CONSTRAINT DF_Tasks_Status DEFAULT ('ToDo'),
    Priority            VARCHAR(20)        NOT NULL CONSTRAINT DF_Tasks_Priority DEFAULT ('Medium'),
    EstimatedComplexity TINYINT            NOT NULL,
    DueDate             DATE               NOT NULL,
    CompletionDate      DATE               NULL,
    CreatedAt           DATETIME2(0)       NOT NULL CONSTRAINT DF_Tasks_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_Tasks PRIMARY KEY CLUSTERED (TaskId),
    CONSTRAINT FK_Tasks_Projects FOREIGN KEY (ProjectId) REFERENCES dbo.Projects (ProjectId),
    CONSTRAINT FK_Tasks_Developers FOREIGN KEY (AssigneeId) REFERENCES dbo.Developers (DeveloperId),
    CONSTRAINT CK_Tasks_Status CHECK (Status IN ('ToDo', 'InProgress', 'Blocked', 'Completed')),
    CONSTRAINT CK_Tasks_Priority CHECK (Priority IN ('Low', 'Medium', 'High')),
    CONSTRAINT CK_Tasks_EstimatedComplexity CHECK (EstimatedComplexity BETWEEN 1 AND 5),
    -- A task has a completion date if, and only if, it is completed.
    CONSTRAINT CK_Tasks_CompletionDate CHECK (
        (Status = 'Completed' AND CompletionDate IS NOT NULL)
        OR (Status <> 'Completed' AND CompletionDate IS NULL)
    )
);
GO

CREATE INDEX IX_Tasks_ProjectId_Status ON dbo.Tasks (ProjectId, Status);
CREATE INDEX IX_Tasks_AssigneeId_Status ON dbo.Tasks (AssigneeId, Status) INCLUDE (DueDate, CompletionDate, EstimatedComplexity);
GO
