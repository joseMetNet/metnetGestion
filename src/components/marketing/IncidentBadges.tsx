"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { IncidentStatus, TaskPriority } from "@/types";
import styles from "./Marketing.module.scss";

const statusStyles: Record<IncidentStatus, string> = {
  Open: styles.statusOpen,
  InProgress: styles.statusInProgress,
  Resolved: styles.statusResolved,
};

const priorityStyles: Record<TaskPriority, string> = {
  High: styles.priorityHigh,
  Medium: styles.priorityMedium,
  Low: styles.priorityLow,
};

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  const { t } = useI18n();
  return <span className={`${styles.badge} ${statusStyles[status]}`}>{t.incidentStatus[status]}</span>;
}

export function IncidentPriorityBadge({ priority }: { priority: TaskPriority }) {
  const { t } = useI18n();
  return (
    <span className={`${styles.priority} ${priorityStyles[priority]}`}>
      <span className={styles.priorityDot} aria-hidden="true" />
      {t.taskPriority[priority]}
    </span>
  );
}
