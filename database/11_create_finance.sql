SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

CREATE TABLE dbo.Companies (
    CompanyId    INT           IDENTITY(1,1) NOT NULL,
    Name         NVARCHAR(150) NOT NULL,
    TaxId        NVARCHAR(30)  NULL,
    ContactName  NVARCHAR(100) NULL,
    ContactEmail NVARCHAR(254) NULL,
    Phone        NVARCHAR(30)  NULL,
    IsActive     BIT           NOT NULL CONSTRAINT DF_Companies_IsActive DEFAULT (1),
    CreatedAt    DATETIME2(0)  NOT NULL CONSTRAINT DF_Companies_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_Companies PRIMARY KEY CLUSTERED (CompanyId),
    CONSTRAINT UQ_Companies_Name UNIQUE (Name)
);

CREATE UNIQUE INDEX UX_Companies_TaxId ON dbo.Companies (TaxId) WHERE TaxId IS NOT NULL;

CREATE TABLE dbo.Contracts (
    ContractId     INT            IDENTITY(1,1) NOT NULL,
    ContractNumber AS ('CT-' + RIGHT('00000' + CAST(ContractId AS VARCHAR(10)), 5)) PERSISTED,
    PartyType      VARCHAR(10)    NOT NULL,
    DeveloperId    INT            NULL,
    CompanyId      INT            NULL,
    ProjectId      INT            NULL,
    Title          NVARCHAR(150)  NOT NULL,
    Description    NVARCHAR(1000) NULL,
    StartDate      DATE           NOT NULL,
    EndDate        DATE           NULL,
    Amount         DECIMAL(18,2)  NOT NULL,
    Currency       CHAR(3)        NOT NULL,
    PaymentTerms   VARCHAR(10)    NOT NULL,
    Status         VARCHAR(10)    NOT NULL CONSTRAINT DF_Contracts_Status DEFAULT ('Draft'),
    DocumentName   NVARCHAR(255)  NULL,
    DocumentType   VARCHAR(30)    NULL,
    DocumentData   VARBINARY(MAX) NULL,
    CreatedBy      INT            NOT NULL,
    CreatedAt      DATETIME2(0)   NOT NULL CONSTRAINT DF_Contracts_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt      DATETIME2(0)   NOT NULL CONSTRAINT DF_Contracts_UpdatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_Contracts PRIMARY KEY CLUSTERED (ContractId),
    CONSTRAINT FK_Contracts_Developers FOREIGN KEY (DeveloperId) REFERENCES dbo.Developers (DeveloperId),
    CONSTRAINT FK_Contracts_Companies FOREIGN KEY (CompanyId) REFERENCES dbo.Companies (CompanyId),
    CONSTRAINT FK_Contracts_Projects FOREIGN KEY (ProjectId) REFERENCES dbo.Projects (ProjectId) ON DELETE SET NULL,
    CONSTRAINT FK_Contracts_Users FOREIGN KEY (CreatedBy) REFERENCES dbo.Users (UserId),
    CONSTRAINT CK_Contracts_PartyType CHECK (PartyType IN ('Developer', 'Company')),
    CONSTRAINT CK_Contracts_Party CHECK (
        (PartyType = 'Developer' AND DeveloperId IS NOT NULL AND CompanyId IS NULL)
        OR (PartyType = 'Company' AND CompanyId IS NOT NULL AND DeveloperId IS NULL)
    ),
    CONSTRAINT CK_Contracts_Dates CHECK (EndDate IS NULL OR EndDate >= StartDate),
    CONSTRAINT CK_Contracts_Amount CHECK (Amount > 0),
    CONSTRAINT CK_Contracts_Currency CHECK (Currency IN ('COP', 'USD')),
    CONSTRAINT CK_Contracts_PaymentTerms CHECK (PaymentTerms IN ('OneTime', 'Monthly', 'Milestone')),
    CONSTRAINT CK_Contracts_Status CHECK (Status IN ('Draft', 'Active', 'Finished', 'Cancelled')),
    CONSTRAINT CK_Contracts_Document CHECK (
        (DocumentData IS NULL AND DocumentName IS NULL AND DocumentType IS NULL)
        OR (DocumentData IS NOT NULL AND DocumentName IS NOT NULL AND DocumentType IN ('application/pdf', 'image/png', 'image/jpeg'))
    )
);

CREATE INDEX IX_Contracts_DeveloperId ON dbo.Contracts (DeveloperId) WHERE DeveloperId IS NOT NULL;
CREATE INDEX IX_Contracts_CompanyId ON dbo.Contracts (CompanyId) WHERE CompanyId IS NOT NULL;
CREATE INDEX IX_Contracts_Status ON dbo.Contracts (Status);

CREATE TABLE dbo.BillingStatements (
    StatementId      INT            IDENTITY(1,1) NOT NULL,
    StatementNumber  AS ('CC-' + RIGHT('00000' + CAST(StatementId AS VARCHAR(10)), 5)) PERSISTED,
    ContractId       INT            NOT NULL,
    IssueDate        DATE           NOT NULL,
    DueDate          DATE           NOT NULL,
    PeriodStart      DATE           NULL,
    PeriodEnd        DATE           NULL,
    Concept          NVARCHAR(500)  NOT NULL,
    Amount           DECIMAL(18,2)  NOT NULL,
    Status           VARCHAR(10)    NOT NULL CONSTRAINT DF_BillingStatements_Status DEFAULT ('Pending'),
    PaidAt           DATE           NULL,
    PaymentReference NVARCHAR(100)  NULL,
    DocumentName     NVARCHAR(255)  NULL,
    DocumentType     VARCHAR(30)    NULL,
    DocumentData     VARBINARY(MAX) NULL,
    CreatedBy        INT            NOT NULL,
    CreatedAt        DATETIME2(0)   NOT NULL CONSTRAINT DF_BillingStatements_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt        DATETIME2(0)   NOT NULL CONSTRAINT DF_BillingStatements_UpdatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT PK_BillingStatements PRIMARY KEY CLUSTERED (StatementId),
    CONSTRAINT FK_BillingStatements_Contracts FOREIGN KEY (ContractId) REFERENCES dbo.Contracts (ContractId),
    CONSTRAINT FK_BillingStatements_Users FOREIGN KEY (CreatedBy) REFERENCES dbo.Users (UserId),
    CONSTRAINT CK_BillingStatements_Dates CHECK (DueDate >= IssueDate),
    CONSTRAINT CK_BillingStatements_Period CHECK (PeriodStart IS NULL OR PeriodEnd IS NULL OR PeriodEnd >= PeriodStart),
    CONSTRAINT CK_BillingStatements_Amount CHECK (Amount > 0),
    CONSTRAINT CK_BillingStatements_Status CHECK (Status IN ('Pending', 'Paid', 'Cancelled')),
    CONSTRAINT CK_BillingStatements_Paid CHECK ((Status = 'Paid' AND PaidAt IS NOT NULL) OR (Status <> 'Paid' AND PaidAt IS NULL)),
    CONSTRAINT CK_BillingStatements_Document CHECK (
        (DocumentData IS NULL AND DocumentName IS NULL AND DocumentType IS NULL)
        OR (DocumentData IS NOT NULL AND DocumentName IS NOT NULL AND DocumentType IN ('application/pdf', 'image/png', 'image/jpeg'))
    )
);

CREATE INDEX IX_BillingStatements_ContractId ON dbo.BillingStatements (ContractId);
CREATE INDEX IX_BillingStatements_Status ON dbo.BillingStatements (Status, DueDate);

INSERT INTO dbo.Companies (Name)
SELECT DISTINCT ClientName
FROM dbo.Projects;

COMMIT TRANSACTION;
GO
