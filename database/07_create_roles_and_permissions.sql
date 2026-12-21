SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

CREATE TABLE dbo.Roles (
    RoleCode  VARCHAR(30)  NOT NULL,
    Name      NVARCHAR(60) NOT NULL,
    SortOrder TINYINT      NOT NULL,

    CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (RoleCode)
);

CREATE TABLE dbo.Modules (
    ModuleCode VARCHAR(30)  NOT NULL,
    Name       NVARCHAR(60) NOT NULL,
    SortOrder  TINYINT      NOT NULL,

    CONSTRAINT PK_Modules PRIMARY KEY CLUSTERED (ModuleCode)
);

CREATE TABLE dbo.RolePermissions (
    RoleCode    VARCHAR(30) NOT NULL,
    ModuleCode  VARCHAR(30) NOT NULL,
    AccessLevel TINYINT     NOT NULL,

    CONSTRAINT PK_RolePermissions PRIMARY KEY CLUSTERED (RoleCode, ModuleCode),
    CONSTRAINT FK_RolePermissions_Roles FOREIGN KEY (RoleCode) REFERENCES dbo.Roles (RoleCode),
    CONSTRAINT FK_RolePermissions_Modules FOREIGN KEY (ModuleCode) REFERENCES dbo.Modules (ModuleCode),
    CONSTRAINT CK_RolePermissions_AccessLevel CHECK (AccessLevel BETWEEN 0 AND 2)
);

CREATE TABLE dbo.UserPermissions (
    UserId      INT         NOT NULL,
    ModuleCode  VARCHAR(30) NOT NULL,
    AccessLevel TINYINT     NOT NULL,

    CONSTRAINT PK_UserPermissions PRIMARY KEY CLUSTERED (UserId, ModuleCode),
    CONSTRAINT FK_UserPermissions_Users FOREIGN KEY (UserId) REFERENCES dbo.Users (UserId) ON DELETE CASCADE,
    CONSTRAINT FK_UserPermissions_Modules FOREIGN KEY (ModuleCode) REFERENCES dbo.Modules (ModuleCode),
    CONSTRAINT CK_UserPermissions_AccessLevel CHECK (AccessLevel BETWEEN 0 AND 2)
);

INSERT INTO dbo.Roles (RoleCode, Name, SortOrder)
VALUES
    ('SuperAdmin', N'Super Admin', 1),
    ('SuperAdminViewer', N'Super Admin (read only)', 2),
    ('FinanceAdmin', N'Finance Admin', 3),
    ('OperationsAdmin', N'Operations Admin', 4),
    ('Developer', N'Developer', 5),
    ('Designer', N'Designer', 6);

INSERT INTO dbo.Modules (ModuleCode, Name, SortOrder)
VALUES
    ('Dashboard', N'Dashboard', 1),
    ('Projects', N'Projects', 2),
    ('Team', N'Team', 3),
    ('Settings', N'Settings', 4),
    ('Finance', N'Finance', 5),
    ('HumanResources', N'Human Resources', 6),
    ('Marketing', N'Marketing', 7);

INSERT INTO dbo.RolePermissions (RoleCode, ModuleCode, AccessLevel)
SELECT r.RoleCode, m.ModuleCode, v.AccessLevel
FROM (VALUES
    ('SuperAdmin',       2, 2, 2, 2, 2, 2, 2),
    ('SuperAdminViewer', 1, 1, 1, 1, 1, 1, 1),
    ('FinanceAdmin',     0, 0, 0, 0, 2, 1, 0),
    ('OperationsAdmin',  1, 2, 2, 2, 0, 0, 2),
    ('Developer',        0, 1, 0, 0, 0, 0, 0),
    ('Designer',         0, 1, 0, 0, 0, 0, 2)
) AS p (RoleCode, Dashboard, Projects, Team, Settings, Finance, HumanResources, Marketing)
CROSS APPLY (VALUES
    ('Dashboard', p.Dashboard),
    ('Projects', p.Projects),
    ('Team', p.Team),
    ('Settings', p.Settings),
    ('Finance', p.Finance),
    ('HumanResources', p.HumanResources),
    ('Marketing', p.Marketing)
) AS v (ModuleCode, AccessLevel)
JOIN dbo.Roles AS r ON r.RoleCode = p.RoleCode
JOIN dbo.Modules AS m ON m.ModuleCode = v.ModuleCode;

ALTER TABLE dbo.Users ADD RoleCode VARCHAR(30) NULL;

COMMIT TRANSACTION;
GO

BEGIN TRANSACTION;

UPDATE dbo.Users SET RoleCode = 'SuperAdmin' WHERE RoleCode IS NULL;

ALTER TABLE dbo.Users ALTER COLUMN RoleCode VARCHAR(30) NOT NULL;
ALTER TABLE dbo.Users ADD CONSTRAINT FK_Users_Roles FOREIGN KEY (RoleCode) REFERENCES dbo.Roles (RoleCode);

ALTER TABLE dbo.Developers ADD UserId INT NULL
    CONSTRAINT FK_Developers_Users FOREIGN KEY REFERENCES dbo.Users (UserId);

COMMIT TRANSACTION;
GO

CREATE UNIQUE INDEX UX_Developers_UserId ON dbo.Developers (UserId) WHERE UserId IS NOT NULL;
GO

CREATE OR ALTER PROCEDURE dbo.CreateUser
    @FirstName NVARCHAR(100),
    @LastName NVARCHAR(100),
    @Email NVARCHAR(254),
    @PasswordHash VARCHAR(255),
    @RoleCode VARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.Users (FirstName, LastName, Email, PasswordHash, RoleCode)
    OUTPUT INSERTED.UserId AS userId
    VALUES (@FirstName, @LastName, @Email, @PasswordHash, @RoleCode);
END;
GO
