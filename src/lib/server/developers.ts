import "server-only";
import type { Developer } from "@/types";
import { getPool } from "./db";

export async function getActiveDevelopers(): Promise<Developer[]> {
  const pool = await getPool();
  const result = await pool.request().query<Developer>(`
    SELECT DeveloperId AS developerId, CONCAT(FirstName, N' ', LastName) AS fullName, Email AS email
    FROM dbo.Developers
    WHERE IsActive = 1 AND DeletedAt IS NULL
    ORDER BY fullName
  `);
  return result.recordset;
}
