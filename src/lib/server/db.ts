import "server-only";
import sql from "mssql";
import { getDatabaseConfig } from "./env";

// Stored globally so that hot reloads in development reuse the same pool.
const globalForDb = globalThis as unknown as { dbPool?: Promise<sql.ConnectionPool> };

const CONNECT_ATTEMPTS = 3;
const TRANSIENT_CODES = new Set(["ESOCKET", "ETIMEOUT", "ECONNRESET", "ECONNCLOSED"]);

function isTransient(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  return typeof code === "string" && TRANSIENT_CODES.has(code);
}

export function getPool(): Promise<sql.ConnectionPool> {
  if (!globalForDb.dbPool) {
    const connect = async () => {
      for (let attempt = 1; ; attempt++) {
        const pool = new sql.ConnectionPool(getDatabaseConfig());
        pool.on("error", (error) => console.error("Database pool error:", error));
        try {
          return await pool.connect();
        } catch (error) {
          await pool.close().catch(() => undefined);
          if (attempt >= CONNECT_ATTEMPTS || !isTransient(error)) throw error;
          await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
        }
      }
    };

    globalForDb.dbPool = connect().catch((error) => {
      // Let the next request retry instead of caching the failure.
      globalForDb.dbPool = undefined;
      throw error;
    });
  }
  return globalForDb.dbPool;
}

export { sql };
