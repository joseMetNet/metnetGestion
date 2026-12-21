/*
  OPTIONAL: sample data for development. Do not run in production.
  Only inserts when all tables are empty. Dates are relative to the current day.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF EXISTS (SELECT 1 FROM dbo.Developers)
    OR EXISTS (SELECT 1 FROM dbo.Projects)
    OR EXISTS (SELECT 1 FROM dbo.Tasks)
BEGIN
    PRINT 'The database already contains data. Nothing was inserted.';
    RETURN;
END;

DECLARE @Today DATE = CAST(SYSUTCDATETIME() AS DATE);

BEGIN TRANSACTION;

INSERT INTO dbo.Developers (FirstName, LastName, Email, IsActive)
VALUES
    (N'Emma', N'Carter', N'emma.carter@example.com', 1),
    (N'Liam', N'Foster', N'liam.foster@example.com', 1),
    (N'Olivia', N'Bennett', N'olivia.bennett@example.com', 1),
    (N'Noah', N'Parker', N'noah.parker@example.com', 1),
    (N'Ava', N'Collins', N'ava.collins@example.com', 0);

INSERT INTO dbo.Projects (Name, ClientName, StartDate, EndDate, Status)
VALUES
    (N'Customer Portal', N'Acme Corp', DATEADD(DAY, -60, @Today), DATEADD(DAY, 60, @Today), 'InProgress'),
    (N'Mobile App', N'Globex', DATEADD(DAY, -30, @Today), DATEADD(DAY, 90, @Today), 'InProgress'),
    (N'Data Migration', N'Initech', DATEADD(DAY, 10, @Today), DATEADD(DAY, 120, @Today), 'Planned');

-- Offsets are days from today; CompletedOffset is NULL for open tasks.
INSERT INTO dbo.Tasks (
    ProjectId, AssigneeId, Title, Description, Status, Priority,
    EstimatedComplexity, DueDate, CompletionDate
)
SELECT
    p.ProjectId, d.DeveloperId, s.Title, s.Description, s.Status, s.Priority,
    s.Complexity, DATEADD(DAY, s.DueOffset, @Today), DATEADD(DAY, s.CompletedOffset, @Today)
FROM (VALUES
    (N'Customer Portal', N'Emma',   N'Design login page',          N'Create the login page layout.',               'Completed',  'High',   2, -40, -41),
    (N'Customer Portal', N'Emma',   N'Build profile page',         N'Let customers edit their contact details.',   'InProgress', 'Medium', 3,   5, NULL),
    (N'Customer Portal', N'Emma',   N'Add invoice history',        N'List past invoices with download links.',     'ToDo',       'Medium', 4,  15, NULL),
    (N'Customer Portal', N'Liam',   N'Create orders endpoint',     N'Expose the orders of a customer.',            'Completed',  'High',   4, -25, -19),
    (N'Customer Portal', N'Liam',   N'Integrate payment gateway',  N'Connect the checkout to the payment provider.','Blocked',   'High',   5,   3, NULL),
    (N'Customer Portal', N'Olivia', N'Write checkout tests',       N'Cover the main checkout scenarios.',          'ToDo',       'Medium', 3,  10, NULL),
    (N'Customer Portal', N'Ava',    N'Define visual style',        N'Agree on colors and typography.',             'Completed',  'Low',    2, -45, -45),
    (N'Mobile App',      N'Liam',   N'Set up push notifications',  N'Register devices and send a test message.',   'InProgress', 'Medium', 4,   8, NULL),
    (N'Mobile App',      N'Olivia', N'Create onboarding screens',  N'Guide new users through the first steps.',    'Completed',  'Medium', 2, -12, -12),
    (N'Mobile App',      N'Olivia', N'Support offline mode',       N'Keep recent data available offline.',         'InProgress', 'High',   5,  20, NULL),
    (N'Mobile App',      N'Noah',   N'Fix crash on startup',       N'The app closes on older devices.',            'InProgress', 'High',   3,  -2, NULL),
    (N'Mobile App',      N'Noah',   N'Prepare store listing',      N'Write the description and take screenshots.', 'ToDo',       'Low',    1,  25, NULL),
    (N'Data Migration',  N'Noah',   N'Map legacy tables',          N'Document how old tables map to the new ones.','ToDo',       'High',   4,  18, NULL),
    (N'Data Migration',  N'Emma',   N'Plan cutover',               N'Define the steps and the rollback plan.',     'ToDo',       'Medium', 3,  40, NULL)
) AS s (ProjectName, FirstName, Title, Description, Status, Priority, Complexity, DueOffset, CompletedOffset)
INNER JOIN dbo.Projects AS p ON p.Name = s.ProjectName
INNER JOIN dbo.Developers AS d ON d.FirstName = s.FirstName;

COMMIT TRANSACTION;
GO
