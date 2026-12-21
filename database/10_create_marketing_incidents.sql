SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

CREATE TABLE dbo.MarketingIncidents (
    IncidentId  INT            IDENTITY(1,1) NOT NULL,
    Title       NVARCHAR(150)  NOT NULL,
    Description NVARCHAR(2000) NOT NULL,
    Status      VARCHAR(20)    NOT NULL CONSTRAINT DF_MarketingIncidents_Status DEFAULT ('Open'),
    Priority    VARCHAR(10)    NOT NULL,
    ProjectId   INT            NULL,
    CreatedBy   INT            NOT NULL,
    CreatedAt   DATETIME2(0)   NOT NULL CONSTRAINT DF_MarketingIncidents_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt   DATETIME2(0)   NOT NULL CONSTRAINT DF_MarketingIncidents_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    ResolvedAt  DATETIME2(0)   NULL,

    CONSTRAINT PK_MarketingIncidents PRIMARY KEY CLUSTERED (IncidentId),
    CONSTRAINT FK_MarketingIncidents_Projects FOREIGN KEY (ProjectId) REFERENCES dbo.Projects (ProjectId) ON DELETE SET NULL,
    CONSTRAINT FK_MarketingIncidents_Users FOREIGN KEY (CreatedBy) REFERENCES dbo.Users (UserId),
    CONSTRAINT CK_MarketingIncidents_Status CHECK (Status IN ('Open', 'InProgress', 'Resolved')),
    CONSTRAINT CK_MarketingIncidents_Priority CHECK (Priority IN ('Low', 'Medium', 'High')),
    CONSTRAINT CK_MarketingIncidents_Title CHECK (LEN(Title) >= 3)
);

CREATE INDEX IX_MarketingIncidents_Status ON dbo.MarketingIncidents (Status, CreatedAt DESC);
CREATE INDEX IX_MarketingIncidents_CreatedBy ON dbo.MarketingIncidents (CreatedBy);
CREATE INDEX IX_MarketingIncidents_ProjectId ON dbo.MarketingIncidents (ProjectId);

CREATE TABLE dbo.MarketingIncidentImages (
    ImageId     INT            IDENTITY(1,1) NOT NULL,
    IncidentId  INT            NOT NULL,
    FileName    NVARCHAR(255)  NOT NULL,
    ContentType VARCHAR(30)    NOT NULL,
    SizeBytes   INT            NOT NULL,
    Data        VARBINARY(MAX) NOT NULL,
    UploadedBy  INT            NOT NULL,
    UploadedAt  DATETIME2(0)   NOT NULL CONSTRAINT DF_MarketingIncidentImages_UploadedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_MarketingIncidentImages PRIMARY KEY CLUSTERED (ImageId),
    CONSTRAINT FK_MarketingIncidentImages_Incidents FOREIGN KEY (IncidentId) REFERENCES dbo.MarketingIncidents (IncidentId) ON DELETE CASCADE,
    CONSTRAINT FK_MarketingIncidentImages_Users FOREIGN KEY (UploadedBy) REFERENCES dbo.Users (UserId),
    CONSTRAINT CK_MarketingIncidentImages_ContentType CHECK (ContentType IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
    CONSTRAINT CK_MarketingIncidentImages_Size CHECK (SizeBytes > 0 AND SizeBytes <= 2097152)
);

CREATE INDEX IX_MarketingIncidentImages_IncidentId ON dbo.MarketingIncidentImages (IncidentId, ImageId);

COMMIT TRANSACTION;
GO
