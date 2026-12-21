import type { ReactNode } from "react";
import { FinanceTabs } from "@/components/finance/FinanceTabs";
import styles from "@/components/finance/Finance.module.scss";
import ui from "@/components/ui/ui.module.scss";
import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { requireAccess } from "@/lib/server/session";

export default async function FinanceLayout({ children }: { children: ReactNode }) {
  const user = await requireAccess("Finance");
  const t = await getDictionary();

  return (
    <section className={ui.page}>
      <div className={styles.header}>
        <div>
          <h1 className={ui.title}>{t.finance.title}</h1>
          <p className={ui.subtitle}>{t.finance.subtitle}</p>
        </div>
        <FinanceTabs />
      </div>
      {!canAccess(user.permissions, "Finance", ACCESS_EDIT) && <div className={ui.notice}>{t.finance.readOnly}</div>}
      {children}
    </section>
  );
}
