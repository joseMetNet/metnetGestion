import type { Dictionary, Locale } from "@/i18n/dictionaries";
import { isLocale } from "@/i18n/dictionaries";
import { detectImageType } from "@/lib/images";

export const APP_NAME_MAX_LENGTH = 40;
export const COMPANY_NAME_MAX_LENGTH = 60;
export const DEFAULT_PRIMARY_COLOR = "#3B82F6";
export const LOGO_MAX_BYTES = 512 * 1024;
export const LOGO_CONTENT_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type LogoContentType = (typeof LOGO_CONTENT_TYPES)[number];

const MIN_CONTRAST_WITH_WHITE = 3;
const COLOR_PATTERN = /^#[0-9A-F]{6}$/;

export interface SettingsInput {
  appName: string;
  companyName: string;
  primaryColor: string;
  defaultLocale: Locale;
}

export interface AppSettings extends SettingsInput {
  logoVersion: string | null;
}

export type SettingsFieldErrors = Partial<Record<keyof SettingsInput, string>>;

type ValidationResult = { success: true; data: SettingsInput } | { success: false; errors: SettingsFieldErrors };

export function getLogoUrl(settings: AppSettings): string | null {
  return settings.logoVersion ? `/api/settings/logo?v=${settings.logoVersion}` : null;
}

function channel(value: number): number {
  const ratio = value / 255;
  return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
}

export function contrastWithWhite(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => channel(parseInt(color.slice(start, start + 2), 16)));
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return 1.05 / (luminance + 0.05);
}

export function isReadableOnWhiteText(color: string): boolean {
  return COLOR_PATTERN.test(color) && contrastWithWhite(color) >= MIN_CONTRAST_WITH_WHITE;
}

export function validateSettings(input: unknown, messages: Dictionary["validation"]): ValidationResult {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const errors: SettingsFieldErrors = {};

  const appName = typeof values.appName === "string" ? values.appName.trim() : "";
  const companyName = typeof values.companyName === "string" ? values.companyName.trim() : "";
  const primaryColor = typeof values.primaryColor === "string" ? values.primaryColor.trim().toUpperCase() : "";

  if (!appName || appName.length > APP_NAME_MAX_LENGTH) errors.appName = messages.appNameRequired(APP_NAME_MAX_LENGTH);
  if (!companyName || companyName.length > COMPANY_NAME_MAX_LENGTH) {
    errors.companyName = messages.companyNameRequired(COMPANY_NAME_MAX_LENGTH);
  }
  if (!COLOR_PATTERN.test(primaryColor)) errors.primaryColor = messages.colorInvalid;
  else if (!isReadableOnWhiteText(primaryColor)) errors.primaryColor = messages.colorTooLight;
  if (!isLocale(values.defaultLocale)) errors.defaultLocale = messages.localeInvalid;

  if (Object.keys(errors).length > 0 || !isLocale(values.defaultLocale)) return { success: false, errors };
  return { success: true, data: { appName, companyName, primaryColor, defaultLocale: values.defaultLocale } };
}

export function detectLogoType(bytes: Uint8Array): LogoContentType | null {
  const type = detectImageType(bytes);
  return LOGO_CONTENT_TYPES.find((item) => item === type) ?? null;
}

export function getBrandCss(primaryColor: string): string | null {
  if (!COLOR_PATTERN.test(primaryColor) || primaryColor === DEFAULT_PRIMARY_COLOR) return null;
  return [
    `:root{--primary:${primaryColor};--primary-hover:color-mix(in srgb,${primaryColor} 82%,#000);--primary-soft:color-mix(in srgb,${primaryColor} 10%,#fff)}`,
    `:root[data-theme="dark"]{--primary:color-mix(in srgb,${primaryColor} 75%,#fff);--primary-hover:${primaryColor};--primary-soft:color-mix(in srgb,${primaryColor} 28%,#1e2433)}`,
  ].join("");
}
