import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { I18nProvider } from "@/i18n/I18nProvider";
import { getDictionary, getLocale } from "@/i18n/server";
import { getSettings } from "@/lib/server/settings";
import { getBrandCss } from "@/lib/settings";
import "./globals.scss";

const inter = Inter({ subsets: ["latin"] });

const FALLBACK_APP_NAME = "NovaTeam";

export async function generateMetadata(): Promise<Metadata> {
  const [t, settings] = await Promise.all([getDictionary(), getSettings().catch(() => null)]);
  return { title: settings?.appName ?? FALLBACK_APP_NAME, description: t.meta.description };
}

// Runs before the first paint so that dark mode does not flash.
const themeScript = `try{if(localStorage.getItem("theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [locale, settings] = await Promise.all([getLocale(), getSettings().catch(() => null)]);
  const brandCss = settings ? getBrandCss(settings.primaryColor) : null;

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {brandCss && <style dangerouslySetInnerHTML={{ __html: brandCss }} />}
      </head>
      <body className={inter.className}>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
