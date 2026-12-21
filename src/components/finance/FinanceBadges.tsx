"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { ContractStatus, PartyType, StatementStatus } from "@/lib/finance";
import styles from "./Finance.module.scss";

const contractTones: Record<ContractStatus, string> = {
  Draft: styles.toneNeutral,
  Active: styles.toneSuccess,
  Finished: styles.toneInfo,
  Cancelled: styles.toneDanger,
};

const statementTones: Record<StatementStatus, string> = {
  Pending: styles.toneWarning,
  Paid: styles.toneSuccess,
  Cancelled: styles.toneNeutral,
};

export function ContractStatusBadge({ status }: { status: ContractStatus }) {
  const { t } = useI18n();
  return <span className={`${styles.badge} ${contractTones[status]}`}>{t.contractStatus[status]}</span>;
}

export function StatementStatusBadge({ status, isOverdue }: { status: StatementStatus; isOverdue: boolean }) {
  const { t } = useI18n();
  if (isOverdue) return <span className={`${styles.badge} ${styles.toneDanger}`}>{t.finance.overdueBadge}</span>;
  return <span className={`${styles.badge} ${statementTones[status]}`}>{t.statementStatus[status]}</span>;
}

export function DirectionBadge({ partyType }: { partyType: PartyType }) {
  const { t } = useI18n();
  return (
    <span className={`${styles.badge} ${partyType === "Company" ? styles.toneSuccess : styles.toneInfo}`}>
      {t.direction[partyType]}
    </span>
  );
}
