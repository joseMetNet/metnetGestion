SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

CREATE TABLE dbo.EmployeeProfiles (
    DeveloperId           INT            NOT NULL,
    DocumentType          VARCHAR(5)     NOT NULL,
    DocumentNumber        NVARCHAR(30)   NOT NULL,
    JobTitle              NVARCHAR(100)  NOT NULL,
    EmploymentType        VARCHAR(12)    NOT NULL,
    HireDate              DATE           NULL,
    Phone                 NVARCHAR(30)   NULL,
    City                  NVARCHAR(80)   NULL,
    EmergencyContactName  NVARCHAR(100)  NULL,
    EmergencyContactPhone NVARCHAR(30)   NULL,
    BankName              NVARCHAR(80)   NULL,
    BankAccountType       VARCHAR(10)    NULL,
    BankAccountNumber     NVARCHAR(30)   NULL,
    Notes                 NVARCHAR(1000) NULL,
    UpdatedAt             DATETIME2(0)   NOT NULL CONSTRAINT DF_EmployeeProfiles_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedBy             INT            NULL,

    CONSTRAINT PK_EmployeeProfiles PRIMARY KEY CLUSTERED (DeveloperId),
    CONSTRAINT FK_EmployeeProfiles_Developers FOREIGN KEY (DeveloperId) REFERENCES dbo.Developers (DeveloperId),
    CONSTRAINT FK_EmployeeProfiles_Users FOREIGN KEY (UpdatedBy) REFERENCES dbo.Users (UserId) ON DELETE SET NULL,
    CONSTRAINT CK_EmployeeProfiles_DocumentType CHECK (DocumentType IN ('CC', 'CE', 'PA', 'NIT')),
    CONSTRAINT CK_EmployeeProfiles_EmploymentType CHECK (EmploymentType IN ('Employee', 'Contractor', 'Intern')),
    CONSTRAINT CK_EmployeeProfiles_BankAccountType CHECK (BankAccountType IS NULL OR BankAccountType IN ('Savings', 'Checking')),
    CONSTRAINT CK_EmployeeProfiles_Bank CHECK (
        (BankName IS NULL AND BankAccountType IS NULL AND BankAccountNumber IS NULL)
        OR (BankName IS NOT NULL AND BankAccountType IS NOT NULL AND BankAccountNumber IS NOT NULL)
    )
);

CREATE UNIQUE INDEX UX_EmployeeProfiles_Document ON dbo.EmployeeProfiles (DocumentType, DocumentNumber);

COMMIT TRANSACTION;
GO
