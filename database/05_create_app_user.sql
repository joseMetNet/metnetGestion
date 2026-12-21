/*
  Creates the login and user the application connects with (DB_USERNAME and
  DB_PASSWORD in .env). It can read and write data and run stored procedures.
  Replace the password before running, and do not commit the real one.

  On a local SQL Server, run the whole file. On Azure SQL, USE is not supported:
  run the first part connected to [master] and the second connected to NovaTeam.
*/
USE [master];
GO
CREATE LOGIN novateam_app WITH PASSWORD = N'<REPLACE_WITH_A_STRONG_PASSWORD>';
GO

USE [NovaTeam];
GO
CREATE USER novateam_app FOR LOGIN novateam_app;
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON SCHEMA::dbo TO novateam_app;
GO
