SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

CREATE TABLE dbo.ProjectMembers (
    ProjectId   INT          NOT NULL,
    DeveloperId INT          NOT NULL,
    AssignedAt  DATETIME2(0) NOT NULL CONSTRAINT DF_ProjectMembers_AssignedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_ProjectMembers PRIMARY KEY CLUSTERED (ProjectId, DeveloperId),
    CONSTRAINT FK_ProjectMembers_Projects FOREIGN KEY (ProjectId) REFERENCES dbo.Projects (ProjectId) ON DELETE CASCADE,
    CONSTRAINT FK_ProjectMembers_Developers FOREIGN KEY (DeveloperId) REFERENCES dbo.Developers (DeveloperId)
);

CREATE INDEX IX_ProjectMembers_DeveloperId ON dbo.ProjectMembers (DeveloperId);

INSERT INTO dbo.ProjectMembers (ProjectId, DeveloperId)
SELECT DISTINCT ProjectId, AssigneeId
FROM dbo.Tasks;

COMMIT TRANSACTION;
GO
