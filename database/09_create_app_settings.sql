SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

CREATE TABLE dbo.AppSettings (
    SettingsId      TINYINT        NOT NULL,
    AppName         NVARCHAR(40)   NOT NULL,
    CompanyName     NVARCHAR(60)   NOT NULL,
    PrimaryColor    CHAR(7)        NOT NULL,
    DefaultLocale   VARCHAR(5)     NOT NULL,
    LogoData        VARBINARY(MAX) NULL,
    LogoContentType VARCHAR(30)    NULL,
    LogoUpdatedAt   DATETIME2(3)   NULL,
    UpdatedAt       DATETIME2(0)   NOT NULL CONSTRAINT DF_AppSettings_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedBy       INT            NULL,

    CONSTRAINT PK_AppSettings PRIMARY KEY CLUSTERED (SettingsId),
    CONSTRAINT CK_AppSettings_SingleRow CHECK (SettingsId = 1),
    CONSTRAINT CK_AppSettings_PrimaryColor CHECK (PrimaryColor LIKE '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'),
    CONSTRAINT CK_AppSettings_DefaultLocale CHECK (DefaultLocale IN ('es', 'en')),
    CONSTRAINT CK_AppSettings_Logo CHECK ((LogoData IS NULL AND LogoContentType IS NULL) OR (LogoData IS NOT NULL AND LogoContentType IN ('image/png', 'image/jpeg', 'image/webp'))),
    CONSTRAINT FK_AppSettings_Users FOREIGN KEY (UpdatedBy) REFERENCES dbo.Users (UserId) ON DELETE SET NULL
);

INSERT INTO dbo.AppSettings (SettingsId, AppName, CompanyName, PrimaryColor, DefaultLocale)
VALUES (1, N'NovaTeam', N'MetNet', '#3B82F6', 'es');

COMMIT TRANSACTION;
GO
