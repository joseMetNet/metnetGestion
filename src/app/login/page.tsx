import type { Metadata } from "next";
import { Nunito, Varela_Round } from "next/font/google";
import Image from "next/image";
import { redirect } from "next/navigation";
import logo from "@/assets/metnet-logo-white.png";
import { LoginBackdrop } from "@/components/login-backdrop/LoginBackdrop";
import { LoginRain } from "@/components/login-rain/LoginRain";
import { LoginForm } from "@/components/login-form/LoginForm";
import { LoginGlobe } from "@/components/login-globe/LoginGlobe";
import { LanguageSwitch } from "@/components/language-switch/LanguageSwitch";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/server/session";
import { getSettings } from "@/lib/server/settings";
import styles from "./page.module.scss";

const nunito = Nunito({ subsets: ["latin"] });
const varelaRound = Varela_Round({ subsets: ["latin"], weight: "400" });

export async function generateMetadata(): Promise<Metadata> {
  const [t, settings] = await Promise.all([getDictionary(), getSettings()]);
  return { title: t.meta.signIn(settings.appName) };
}

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  const [t, settings] = await Promise.all([getDictionary(), getSettings()]);

  return (
    <div className={`${styles.loginPage} ${nunito.className}`}>
      <LoginBackdrop />
      <LoginRain />
      <LanguageSwitch className={styles.language} />
      <div className={styles.visual}>
        <LoginGlobe />
      </div>
      <main className={styles.card}>
        <Image className={styles.logo} src={logo} alt={settings.companyName} sizes="150px" loading="eager" />
        <h1 className={varelaRound.className}>{settings.appName}</h1>
        <p>{t.login.subtitle(settings.companyName)}</p>
        <LoginForm />
      </main>
      <footer className={styles.footer}>© {new Date().getFullYear()} {settings.companyName} · {settings.appName}</footer>
    </div>
  );
}
