"use client";

import { useEffect, useRef } from "react";
import { TaskAttachments } from "@/components/task-attachments/TaskAttachments";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import type { Task } from "@/types";
import styles from "./ProjectTasks.module.scss";
import { PriorityBadge, StatusBadge } from "./TaskBadges";

interface TaskDetailProps {
  task: Task;
  timeZone: string;
  onClose: () => void;
}

export function TaskDetail({ task, timeZone, onClose }: TaskDetailProps) {
  const { t } = useI18n();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const details = [
    { label: t.taskDetail.assignee, value: task.assigneeName },
    { label: t.taskDetail.status, value: <StatusBadge status={task.status} /> },
    { label: t.taskDetail.priority, value: <PriorityBadge priority={task.priority} /> },
    { label: t.taskDetail.dueDate, value: formatDate(task.dueDate, t.dateLocale) },
    { label: t.taskDetail.complexity, value: `${task.estimatedComplexity} / 5` },
    { label: t.taskDetail.created, value: formatDate(task.createdAt, t.dateLocale, timeZone) },
  ];

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <h3 id="task-detail-title">{task.title}</h3>
          <button ref={closeButtonRef} type="button" className={styles.modalClose} aria-label={t.common.close} onClick={onClose}>
            ✕
          </button>
        </div>
        <div className={styles.modalBody}>
          <p className={styles.modalDescription}>{task.description}</p>
          <div className={styles.modalMeta}>
            {details.map(({ label, value }) => (
              <div key={label} className={styles.metaItem}>
                <span className={styles.metaLabel}>{label}</span>
                <div className={styles.metaValue}>{value}</div>
              </div>
            ))}
          </div>
          <div className={styles.modalAttachments}>
            <TaskAttachments taskId={task.taskId} timeZone={timeZone} />
          </div>
        </div>
      </div>
    </div>
  );
}
