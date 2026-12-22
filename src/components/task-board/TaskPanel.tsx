"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DeleteButton } from "@/components/delete-button/DeleteButton";
import { PriorityBadge, StatusBadge } from "@/components/project-tasks/TaskBadges";
import { TaskAttachments } from "@/components/task-attachments/TaskAttachments";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { TASK_NOTE_MAX_LENGTH, type BoardTask, type TaskActivity } from "@/lib/task-activity";
import { TASK_STATUSES, type TaskStatus } from "@/types";
import styles from "./TaskBoard.module.scss";

interface TaskPanelProps {
  task: BoardTask;
  timeZone: string;
  isScoped: boolean;
  busy: boolean;
  onStatusChange: (task: BoardTask, status: TaskStatus, note?: string | null) => Promise<boolean>;
  onNotesChange: (noteCount: number) => void;
  onClose: () => void;
}

function getInitials(name: string | null) {
  return (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function TaskPanel({ task, timeZone, isScoped, busy, onStatusChange, onNotesChange, onClose }: TaskPanelProps) {
  const { t } = useI18n();
  const [activity, setActivity] = useState<TaskActivity[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const router = useRouter();

  const dateTime = (value: string) =>
    new Date(value).toLocaleString(t.dateLocale, { timeZone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  const load = useCallback(async () => {
    const response = await sendJson<TaskActivity[]>(`/api/tasks/${task.taskId}/activity`, "GET");
    if (response.ok && response.data) {
      setActivity(response.data);
      setLoadError("");
    } else {
      setLoadError(response.error ?? t.common.genericError);
    }
  }, [task.taskId, t]);

  useEffect(() => {
    let active = true;
    void sendJson<TaskActivity[]>(`/api/tasks/${task.taskId}/activity`, "GET").then((response) => {
      if (!active) return;
      if (response.ok && response.data) setActivity(response.data);
      else setLoadError(response.error ?? t.common.genericError);
    });
    return () => {
      active = false;
    };
  }, [task.taskId, t]);

  async function changeStatus(status: TaskStatus) {
    const text = note.trim();
    if (text.length > TASK_NOTE_MAX_LENGTH) {
      setNoteError(t.validation.maxLength(TASK_NOTE_MAX_LENGTH));
      return;
    }
    if (await onStatusChange(task, status, text || null)) {
      if (text) setNote("");
      await load();
    }
  }

  async function postNote(event: FormEvent) {
    event.preventDefault();
    const text = note.trim();
    if (!text) {
      setNoteError(t.validation.noteRequired);
      return;
    }
    if (text.length > TASK_NOTE_MAX_LENGTH) {
      setNoteError(t.validation.maxLength(TASK_NOTE_MAX_LENGTH));
      return;
    }
    setIsPosting(true);
    setNoteError("");
    const response = await sendJson<TaskActivity[]>(`/api/tasks/${task.taskId}/activity`, "POST", { body: text });
    setIsPosting(false);
    if (!response.ok || !response.data) {
      setNoteError(response.error ?? t.common.genericError);
      return;
    }
    setActivity(response.data);
    setNote("");
    onNotesChange(response.data.filter((item) => item.body).length);
  }

  const details = [
    ...(isScoped ? [] : [{ label: t.taskDetail.assignee, value: task.assigneeName }]),
    { label: t.taskBoard.project, value: <Link href={`/projects/${task.projectId}`}>{task.projectName}</Link> },
    { label: t.taskDetail.priority, value: <PriorityBadge priority={task.priority} /> },
    {
      label: t.taskDetail.dueDate,
      value: <span className={task.isOverdue ? styles.lateText : undefined}>{formatDate(task.dueDate, t.dateLocale)}</span>,
    },
    { label: t.taskDetail.complexity, value: `${task.estimatedComplexity} / 5` },
    ...(task.completionDate ? [{ label: t.taskBoard.completedOn, value: formatDate(task.completionDate, t.dateLocale) }] : []),
  ];

  return (
    <Modal title={task.title} onClose={onClose} wide>
      <div className={styles.panel}>
        {task.description && <p className={styles.description}>{task.description}</p>}

        <dl className={styles.details}>
          {details.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>

        <section className={styles.block}>
          <h3>{t.taskDetail.status}</h3>
          {task.canWork ? (
            <div className={styles.statusPicker} role="group" aria-label={t.taskDetail.status}>
              {TASK_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`${styles.statusOption} ${styles[`status${status}`]} ${task.status === status ? styles.statusCurrent : ""}`}
                  aria-pressed={task.status === status}
                  disabled={busy}
                  onClick={() => void changeStatus(status)}
                >
                  <span className={styles.columnDot} />
                  {t.taskStatus[status]}
                </button>
              ))}
            </div>
          ) : (
            <StatusBadge status={task.status} />
          )}
          {task.canWork && <span className={ui.hint}>{t.taskBoard.statusHint}</span>}
        </section>

        <div className={styles.block}>
          <TaskAttachments taskId={task.taskId} timeZone={timeZone} />
        </div>

        <section className={styles.block}>
          <h3>{t.taskBoard.activityTitle}</h3>
          {loadError && <div className={ui.alertError}>{loadError}</div>}
          {!activity && !loadError && <p className={ui.hint}>{t.taskBoard.loading}</p>}
          {activity && activity.length === 0 && <p className={ui.hint}>{t.taskBoard.noActivity}</p>}
          {activity && activity.length > 0 && (
            <ol className={styles.timeline}>
              {activity.map((item) => (
                <li key={item.activityId} className={`${styles.entry} ${item.isMine ? styles.entryMine : ""}`}>
                  <span className={styles.entryAvatar}>{getInitials(item.authorName)}</span>
                  <div className={styles.entryBody}>
                    <div className={styles.entryHead}>
                      <strong>{item.isMine ? t.taskBoard.you : (item.authorName ?? t.taskBoard.formerUser)}</strong>
                      <time dateTime={item.createdAt}>{dateTime(item.createdAt)}</time>
                    </div>
                    {item.kind === "StatusChange" && item.fromStatus && item.toStatus && (
                      <p className={styles.entryChange}>
                        {t.taskBoard.movedFrom}
                        <StatusBadge status={item.fromStatus} />
                        {t.taskBoard.movedTo}
                        <StatusBadge status={item.toStatus} />
                      </p>
                    )}
                    {item.body && <p className={styles.entryText}>{item.body}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}

          {task.canWork && (
            <form className={styles.composer} onSubmit={postNote} noValidate>
              <label htmlFor="task-note" className={styles.srOnly}>
                {t.taskBoard.notePlaceholder}
              </label>
              <textarea
                id="task-note"
                rows={3}
                maxLength={TASK_NOTE_MAX_LENGTH}
                placeholder={t.taskBoard.notePlaceholder}
                value={note}
                aria-invalid={noteError ? true : undefined}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteError("");
                }}
              />
              <div className={styles.composerFooter}>
                <span className={noteError ? ui.fieldError : ui.hint}>
                  {noteError || `${note.length}/${TASK_NOTE_MAX_LENGTH}`}
                </span>
                <button type="submit" className={ui.primaryButton} disabled={isPosting}>
                  {isPosting ? t.taskBoard.posting : t.taskBoard.addNote}
                </button>
              </div>
            </form>
          )}
        </section>

        <div className={styles.panelActions}>
          <DeleteButton
            url={`/api/tasks/${task.taskId}`}
            title={t.deletion.taskTitle}
            message={t.deletion.taskText(task.title)}
            onDeleted={() => {
              onClose();
              router.refresh();
            }}
          />
        </div>
      </div>
    </Modal>
  );
}
