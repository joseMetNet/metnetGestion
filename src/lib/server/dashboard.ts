import "server-only";
import type { DeveloperDelayRisk, DeveloperWorkload } from "@/types";
import { getPool, sql } from "./db";
import { getToday } from "./env";

export async function getDeveloperWorkload(): Promise<DeveloperWorkload[]> {
  const pool = await getPool();
  const result = await pool.request().execute<DeveloperWorkload>("dbo.GetDeveloperWorkload");
  return result.recordset;
}

export async function getDeveloperDelayRisk(): Promise<DeveloperDelayRisk[]> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("Today", sql.Date, getToday())
    .execute<DeveloperDelayRisk>("dbo.GetDeveloperDelayRisk");
  return result.recordset;
}
