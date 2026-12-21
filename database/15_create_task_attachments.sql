SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TaskAttachments', N'U') IS NULL
BEGIN
    BEGIN TRANSACTION;

    CREATE TABLE dbo.TaskAttachments (
        AttachmentId INT            IDENTITY(1,1) NOT NULL,
        TaskId       INT            NOT NULL,
        FileName     NVARCHAR(255)  NOT NULL,
        ContentType  VARCHAR(100)   NOT NULL,
        SizeBytes    INT            NOT NULL,
        Data         VARBINARY(MAX) NOT NULL,
        UploadedBy   INT            NULL,
        UploadedAt   DATETIME2(0)   NOT NULL CONSTRAINT DF_TaskAttachments_UploadedAt DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT PK_TaskAttachments PRIMARY KEY CLUSTERED (AttachmentId),
        CONSTRAINT FK_TaskAttachments_Tasks FOREIGN KEY (TaskId) REFERENCES dbo.Tasks (TaskId) ON DELETE CASCADE,
        CONSTRAINT FK_TaskAttachments_Users FOREIGN KEY (UploadedBy) REFERENCES dbo.Users (UserId) ON DELETE SET NULL,
        CONSTRAINT CK_TaskAttachments_Size CHECK (SizeBytes > 0 AND SizeBytes <= 5242880),
        CONSTRAINT CK_TaskAttachments_ContentType CHECK (ContentType IN (
            'image/png', 'image/jpeg', 'image/webp', 'image/gif',
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint',
            'application/zip', 'text/plain', 'text/csv'
        ))
    );

    CREATE INDEX IX_TaskAttachments_TaskId ON dbo.TaskAttachments (TaskId, AttachmentId);

    COMMIT TRANSACTION;
END
GO
