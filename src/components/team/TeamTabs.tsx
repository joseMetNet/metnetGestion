"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./Team.module.scss";

export function TeamTabs() {
  const { t } = useI18n();
  const pathname = usePathname();
  const tabs = [
    { href: "/team", label: t.teamTabs.users, isActive: pathname === "/team" },
    { href: "/team/roles", label: t.teamTabs.roles, isActive: pathname.startsWith("/team/roles") },
  ];

  return (
    <nav className={styles.tabs} aria-label={t.team.title}>
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`${styles.tab} ${tab.isActive ? styles.tabActive : ""}`}
          aria-current={tab.isActive ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
