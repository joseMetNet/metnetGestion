"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { ProjectStatus } from "@/types";
import styles from "./Projects.module.scss";

const statusStyles: Record<ProjectStatus, string> = {
  Planned: styles.statusPlanned,
  InProgress: styles.statusInProgress,
  Completed: styles.statusCompleted,
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { t } = useI18n();
  return <span className={`${styles.statusBadge} ${statusStyles[status]}`}>{t.projectStatus[status]}</span>;
}
