SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE TABLE dbo.Users (
    UserId       INT IDENTITY(1, 1) NOT NULL,
    FirstName    NVARCHAR(100)      NOT NULL,
    LastName     NVARCHAR(100)      NOT NULL,
    Email        NVARCHAR(254)      NOT NULL,
    PasswordHash VARCHAR(255)       NOT NULL,
    IsActive     BIT                NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
    CreatedAt    DATETIME2(0)       NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSUTCDATETIME()),
    LastLoginAt  DATETIME2(0)       NULL,

    CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (UserId),
    CONSTRAINT UQ_Users_Email UNIQUE (Email)
);
GO

CREATE OR ALTER PROCEDURE dbo.CreateUser
    @FirstName NVARCHAR(100),
    @LastName NVARCHAR(100),
    @Email NVARCHAR(254),
    @PasswordHash VARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.Users (FirstName, LastName, Email, PasswordHash)
    OUTPUT INSERTED.UserId AS userId
    VALUES (@FirstName, @LastName, @Email, @PasswordHash);
END;
GO

CREATE OR ALTER PROCEDURE dbo.RecordUserLogin
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.Users
    SET LastLoginAt = SYSUTCDATETIME()
    WHERE UserId = @UserId;
END;
GO
