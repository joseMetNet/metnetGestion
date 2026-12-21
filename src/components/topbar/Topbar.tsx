"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoonIcon, PlusIcon, SunIcon } from "@/components/icons";
import { LanguageSwitch } from "@/components/language-switch/LanguageSwitch";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./Topbar.module.scss";

function toggleTheme() {
  const root = document.documentElement;
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = theme;
  localStorage.setItem("theme", theme);
}

export function Topbar({ canCreateTasks, appName }: { canCreateTasks: boolean; appName: string }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const titles: [string, string][] = [
    ["/projects", t.topbar.projectTasks],
    ["/tasks", t.topbar.tasks],
    ["/new-task", t.topbar.newTask],
    ["/marketing", t.topbar.marketing],
    ["/finance", t.topbar.finance],
    ["/human-resources", t.topbar.humanResources],
    ["/team", t.topbar.team],
    ["/settings", t.topbar.settings],
  ];
  const title = titles.find(([path]) => pathname.startsWith(path))?.[1] ?? t.topbar.dashboard;

  return (
    <header className={styles.topbar}>
      <div className={styles.topbarTitle}>
        <h2>{title}</h2>
        <span>{appName}</span>
      </div>

      <div className={styles.topbarActions}>
        <LanguageSwitch />
        <div className={styles.themeToggle}>
          <SunIcon size={14} />
          <button type="button" className={styles.toggleTrack} aria-label={t.common.toggleTheme} onClick={toggleTheme}>
            <span className={styles.toggleThumb} />
          </button>
          <MoonIcon size={14} />
        </div>

        {canCreateTasks && (
          <Link href="/new-task" className={styles.btnNewTask}>
            <PlusIcon size={16} />
            {t.topbar.newTaskButton}
          </Link>
        )}

      </div>
    </header>
  );
}
