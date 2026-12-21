import "server-only";
import { cookies } from "next/headers";
import { getSettings } from "@/lib/server/settings";
import { DEFAULT_LOCALE, dictionaries, isLocale, LOCALE_COOKIE, type Locale } from "./dictionaries";

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(value)) return value;
  const settings = await getSettings().catch(() => null);
  return settings?.defaultLocale ?? DEFAULT_LOCALE;
}

export async function getDictionary() {
  return dictionaries[await getLocale()];
}
