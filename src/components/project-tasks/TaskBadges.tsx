"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { TaskPriority, TaskStatus } from "@/types";
import styles from "./ProjectTasks.module.scss";

const statusStyles: Record<TaskStatus, string> = {
  ToDo: styles.badgeTodo,
  InProgress: styles.badgeInprogress,
  Blocked: styles.badgeBlocked,
  Completed: styles.badgeCompleted,
};

const priorityStyles: Record<TaskPriority, string> = {
  Low: styles.priorityLow,
  Medium: styles.priorityMedium,
  High: styles.priorityHigh,
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const { t } = useI18n();

  return (
    <span className={`${styles.badge} ${statusStyles[status]}`}>
      <span className={styles.badgeDot} />
      {t.taskStatus[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const { t } = useI18n();

  return (
    <span className={`${styles.badge} ${styles.badgePriority} ${priorityStyles[priority]}`}>
      {t.taskPriority[priority]}
    </span>
  );
}
