SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

ALTER TABLE dbo.Roles ADD
    NameEn    NVARCHAR(60) NULL,
    NameEs    NVARCHAR(60) NULL,
    Tier      VARCHAR(20)  NULL,
    IsSystem  BIT          NOT NULL CONSTRAINT DF_Roles_IsSystem DEFAULT 0,
    CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_Roles_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_Roles_UpdatedAt DEFAULT SYSUTCDATETIME();

COMMIT TRANSACTION;
GO

BEGIN TRANSACTION;

UPDATE r
SET NameEn = v.NameEn, NameEs = v.NameEs, Tier = v.Tier, IsSystem = 1
FROM dbo.Roles AS r
JOIN (VALUES
    ('SuperAdmin',       N'Super Admin',             N'Super Admin',                 'SuperAdmin'),
    ('SuperAdminViewer', N'Super Admin - Read only', N'Super Admin - Solo lectura',  'SuperAdmin'),
    ('FinanceAdmin',     N'Admin - Finance',         N'Admin - Finanzas',            'Admin'),
    ('OperationsAdmin',  N'Admin - Operations',      N'Admin - Operaciones',         'Admin'),
    ('Developer',        N'Developer',               N'Desarrollador',               'Member'),
    ('Designer',         N'Designer',                N'Dise' + NCHAR(241) + N'ador',  'Member')
) AS v (RoleCode, NameEn, NameEs, Tier) ON v.RoleCode = r.RoleCode;

UPDATE dbo.Roles
SET NameEn = COALESCE(NameEn, Name), NameEs = COALESCE(NameEs, Name), Tier = COALESCE(Tier, 'Member')
WHERE NameEn IS NULL OR NameEs IS NULL OR Tier IS NULL;

ALTER TABLE dbo.Roles ALTER COLUMN NameEn NVARCHAR(60) NOT NULL;
ALTER TABLE dbo.Roles ALTER COLUMN NameEs NVARCHAR(60) NOT NULL;
ALTER TABLE dbo.Roles ALTER COLUMN Tier VARCHAR(20) NOT NULL;
ALTER TABLE dbo.Roles ADD CONSTRAINT CK_Roles_Tier CHECK (Tier IN ('SuperAdmin', 'Admin', 'Member'));
ALTER TABLE dbo.Roles DROP COLUMN Name;

COMMIT TRANSACTION;
GO

CREATE UNIQUE INDEX UX_Roles_NameEn ON dbo.Roles (NameEn);
CREATE UNIQUE INDEX UX_Roles_NameEs ON dbo.Roles (NameEs);
GO
