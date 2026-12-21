import "server-only";
import { cache } from "react";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/dictionaries";
import type { AppSettings, LogoContentType, SettingsInput } from "@/lib/settings";
import { getPool, sql } from "./db";

interface SettingsRow {
  appName: string;
  companyName: string;
  primaryColor: string;
  defaultLocale: string;
  logoUpdatedAt: Date | null;
}

export interface Logo {
  data: Buffer;
  contentType: string;
}

export const getSettings = cache(async (): Promise<AppSettings> => {
  const pool = await getPool();
  const result = await pool.request().query<SettingsRow>(
    `SELECT AppName AS appName, CompanyName AS companyName, PrimaryColor AS primaryColor,
            DefaultLocale AS defaultLocale, LogoUpdatedAt AS logoUpdatedAt
     FROM dbo.AppSettings
     WHERE SettingsId = 1`,
  );
  const row = result.recordset[0];
  if (!row) throw new Error("dbo.AppSettings has no row. Run database/09_create_app_settings.sql.");

  return {
    appName: row.appName,
    companyName: row.companyName,
    primaryColor: row.primaryColor,
    defaultLocale: isLocale(row.defaultLocale) ? row.defaultLocale : DEFAULT_LOCALE,
    logoVersion: row.logoUpdatedAt ? String(row.logoUpdatedAt.getTime()) : null,
  };
});

export async function updateSettings(input: SettingsInput, userId: number): Promise<void> {
  const pool = await getPool();
  await pool
    .request()
    .input("appName", sql.NVarChar(40), input.appName)
    .input("companyName", sql.NVarChar(60), input.companyName)
    .input("primaryColor", sql.Char(7), input.primaryColor)
    .input("defaultLocale", sql.VarChar(5), input.defaultLocale)
    .input("userId", sql.Int, userId)
    .query(
      `UPDATE dbo.AppSettings
       SET AppName = @appName, CompanyName = @companyName, PrimaryColor = @primaryColor,
           DefaultLocale = @defaultLocale, UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @userId
       WHERE SettingsId = 1`,
    );
}

export async function getLogo(): Promise<Logo | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .query<{ data: Buffer | null; contentType: string | null }>(
      "SELECT LogoData AS data, LogoContentType AS contentType FROM dbo.AppSettings WHERE SettingsId = 1",
    );
  const row = result.recordset[0];
  return row?.data && row.contentType ? { data: row.data, contentType: row.contentType } : null;
}

export async function saveLogo(data: Buffer | null, contentType: LogoContentType | null, userId: number): Promise<void> {
  const pool = await getPool();
  await pool
    .request()
    .input("data", sql.VarBinary(sql.MAX), data)
    .input("contentType", sql.VarChar(30), contentType)
    .input("userId", sql.Int, userId)
    .query(
      `UPDATE dbo.AppSettings
       SET LogoData = @data, LogoContentType = @contentType,
           LogoUpdatedAt = CASE WHEN @data IS NULL THEN NULL ELSE SYSUTCDATETIME() END,
           UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @userId
       WHERE SettingsId = 1`,
    );
}
