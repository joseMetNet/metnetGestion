/*
  Creates the NovaTeam database.
  Run while connected to [master]. On Azure SQL, create the database from the
  portal instead and start from 02_create_tables.sql.
*/
IF DB_ID(N'NovaTeam') IS NULL
    CREATE DATABASE [NovaTeam];
GO
