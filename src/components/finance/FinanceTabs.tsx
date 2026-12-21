"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./Finance.module.scss";

export function FinanceTabs() {
  const { t } = useI18n();
  const pathname = usePathname();
  const tabs = [
    { href: "/finance", label: t.finance.tabs.statements, isActive: pathname === "/finance" },
    { href: "/finance/contracts", label: t.finance.tabs.contracts, isActive: pathname.startsWith("/finance/contracts") },
    { href: "/finance/companies", label: t.finance.tabs.companies, isActive: pathname.startsWith("/finance/companies") },
  ];

  return (
    <nav className={styles.tabs} aria-label={t.finance.title}>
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
