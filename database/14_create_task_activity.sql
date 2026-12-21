SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

CREATE TABLE dbo.TaskActivity (
    ActivityId INT IDENTITY(1, 1) NOT NULL,
    TaskId     INT                NOT NULL,
    UserId     INT                NULL,
    Kind       VARCHAR(20)        NOT NULL,
    Body       NVARCHAR(1000)     NULL,
    FromStatus VARCHAR(20)        NULL,
    ToStatus   VARCHAR(20)        NULL,
    CreatedAt  DATETIME2(0)       NOT NULL CONSTRAINT DF_TaskActivity_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_TaskActivity PRIMARY KEY CLUSTERED (ActivityId),
    CONSTRAINT FK_TaskActivity_Tasks FOREIGN KEY (TaskId) REFERENCES dbo.Tasks (TaskId) ON DELETE CASCADE,
    CONSTRAINT FK_TaskActivity_Users FOREIGN KEY (UserId) REFERENCES dbo.Users (UserId) ON DELETE SET NULL,
    CONSTRAINT CK_TaskActivity_Kind CHECK (Kind IN ('Comment', 'StatusChange')),
    CONSTRAINT CK_TaskActivity_Statuses CHECK (
        FromStatus IS NULL OR FromStatus IN ('ToDo', 'InProgress', 'Blocked', 'Completed')
    ),
    CONSTRAINT CK_TaskActivity_ToStatus CHECK (
        ToStatus IS NULL OR ToStatus IN ('ToDo', 'InProgress', 'Blocked', 'Completed')
    ),
    CONSTRAINT CK_TaskActivity_Shape CHECK (
        (Kind = 'Comment' AND Body IS NOT NULL AND FromStatus IS NULL AND ToStatus IS NULL)
        OR (Kind = 'StatusChange' AND FromStatus IS NOT NULL AND ToStatus IS NOT NULL AND FromStatus <> ToStatus)
    )
);

CREATE INDEX IX_TaskActivity_TaskId ON dbo.TaskActivity (TaskId, CreatedAt);

ALTER TABLE dbo.Tasks ADD UpdatedAt DATETIME2(0) NULL;

UPDATE dbo.RolePermissions
SET AccessLevel = 1
WHERE ModuleCode = 'Dashboard'
  AND AccessLevel = 0
  AND RoleCode IN (SELECT RoleCode FROM dbo.Roles WHERE Tier = 'Member');

COMMIT TRANSACTION;
GO
