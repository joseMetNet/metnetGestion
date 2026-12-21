"use client";

import { useCallback, useMemo, useState } from "react";
import { CalendarIcon, ChevronDownIcon, FilterIcon, MessageIcon, SearchIcon } from "@/components/icons";
import { PriorityBadge } from "@/components/project-tasks/TaskBadges";
import { sendJson } from "@/components/ui/api";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import type { BoardTask } from "@/lib/task-activity";
import { TASK_STATUSES, type TaskStatus } from "@/types";
import { TaskPanel } from "./TaskPanel";
import styles from "./TaskBoard.module.scss";

const COMPLETED_PREVIEW = 6;

const columnTone: Record<TaskStatus, string> = {
  ToDo: styles.toneTodo,
  InProgress: styles.toneProgress,
  Blocked: styles.toneBlocked,
  Completed: styles.toneDone,
};

interface TaskBoardProps {
  tasks: BoardTask[];
  isScoped: boolean;
  canWorkAny: boolean;
  timeZone: string;
  initialTaskId: number | null;
}

export function TaskBoard({ tasks, isScoped, canWorkAny, timeZone, initialTaskId }: TaskBoardProps) {
  const { t } = useI18n();
  const [overrides, setOverrides] = useState<Record<number, BoardTask>>({});
  const [busyIds, setBusyIds] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [project, setProject] = useState("");
  const [assignee, setAssignee] = useState("");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [showAllDone, setShowAllDone] = useState(false);
  const [openId, setOpenId] = useState<number | null>(
    initialTaskId && tasks.some((task) => task.taskId === initialTaskId) ? initialTaskId : null,
  );
  const close = useCallback(() => setOpenId(null), []);

  const merged = useMemo(() => tasks.map((task) => overrides[task.taskId] ?? task), [tasks, overrides]);
  const projects = useMemo(
    () => [...new Map(merged.map((task) => [task.projectId, task.projectName])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [merged],
  );
  const assignees = useMemo(
    () => [...new Map(merged.map((task) => [task.assigneeId, task.assigneeName])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [merged],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return merged.filter(
      (task) =>
        `${task.title} ${task.projectName} ${task.assigneeName}`.toLowerCase().includes(query) &&
        (!project || task.projectId === Number(project)) &&
        (!assignee || task.assigneeId === Number(assignee)) &&
        (!onlyOverdue || task.isOverdue),
    );
  }, [merged, search, project, assignee, onlyOverdue]);

  const update = useCallback((task: BoardTask) => setOverrides((current) => ({ ...current, [task.taskId]: task })), []);

  const changeStatus = useCallback(
    async (task: BoardTask, status: TaskStatus, note: string | null = null): Promise<boolean> => {
      if (task.status === status) return true;
      setError("");
      setBusyIds((current) => [...current, task.taskId]);
      update({ ...task, status, isOverdue: status !== "Completed" && task.isOverdue });
      const response = await sendJson<BoardTask>(`/api/tasks/${task.taskId}/status`, "PUT", { status, note });
      setBusyIds((current) => current.filter((id) => id !== task.taskId));
      if (response.ok && response.data) {
        update({ ...response.data, noteCount: response.data.noteCount });
        return true;
      }
      update(task);
      setError(response.error ?? t.common.genericError);
      return false;
    },
    [t, update],
  );

  const openTask = merged.find((task) => task.taskId === openId) ?? null;
  const overdueCount = merged.filter((task) => task.isOverdue).length;

  return (
    <section className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>{isScoped ? t.taskBoard.myTitle : t.taskBoard.title}</h1>
          <p className={ui.subtitle}>{isScoped ? t.taskBoard.mySubtitle : t.taskBoard.subtitle}</p>
        </div>
      </div>

      {!canWorkAny && <div className={ui.notice}>{t.taskBoard.readOnly}</div>}
      {error && (
        <div className={ui.alertError} role="alert">
          {error}
        </div>
      )}

      <div className={ui.filters}>
        <div className={ui.searchBox}>
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder={t.taskBoard.searchPlaceholder}
            aria-label={t.taskBoard.searchPlaceholder}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className={ui.filterGroup}>
          <FilterIcon size={14} />
          <select aria-label={t.taskBoard.filterProject} value={project} onChange={(event) => setProject(event.target.value)}>
            <option value="">{t.taskBoard.allProjects}</option>
            {projects.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDownIcon size={14} className={ui.chevron} />
        </div>
        {!isScoped && (
          <div className={ui.filterGroup}>
            <FilterIcon size={14} />
            <select aria-label={t.taskBoard.filterAssignee} value={assignee} onChange={(event) => setAssignee(event.target.value)}>
              <option value="">{t.taskBoard.allAssignees}</option>
              {assignees.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDownIcon size={14} className={ui.chevron} />
          </div>
        )}
        <button
          type="button"
          className={`${styles.toggle} ${onlyOverdue ? styles.toggleOn : ""}`}
          aria-pressed={onlyOverdue}
          onClick={() => setOnlyOverdue(!onlyOverdue)}
        >
          {t.taskBoard.onlyOverdue(overdueCount)}
        </button>
      </div>

      <div className={styles.board}>
        {TASK_STATUSES.map((status) => {
          const column = filtered.filter((task) => task.status === status);
          if (status === "Completed") column.sort((a, b) => (b.completionDate ?? "").localeCompare(a.completionDate ?? ""));
          const visible = status === "Completed" && !showAllDone ? column.slice(0, COMPLETED_PREVIEW) : column;
          return (
            <section key={status} className={`${styles.column} ${columnTone[status]}`} aria-label={t.taskStatus[status]}>
              <header className={styles.columnHeader}>
                <span className={styles.columnDot} />
                <h2>{t.taskStatus[status]}</h2>
                <span className={styles.columnCount}>{column.length}</span>
              </header>
              <div className={styles.cards}>
                {visible.length === 0 && <p className={styles.emptyColumn}>{t.taskBoard.emptyColumn}</p>}
                {visible.map((task) => (
                  <article key={task.taskId} className={`${styles.card} ${task.isOverdue ? styles.cardLate : ""}`}>
                    <button type="button" className={styles.cardOpen} onClick={() => setOpenId(task.taskId)}>
                      <span className={styles.cardTop}>
                        <PriorityBadge priority={task.priority} />
                        {task.isOverdue && <span className={styles.lateTag}>{t.taskBoard.overdue}</span>}
                      </span>
                      <strong className={styles.cardTitle}>{task.title}</strong>
                      <span className={styles.cardMeta}>{isScoped ? task.projectName : `${task.projectName} · ${task.assigneeName}`}</span>
                      <span className={styles.cardFooter}>
                        <span className={styles.metaIcon}>
                          <CalendarIcon size={13} />
                          {formatDate(task.dueDate, t.dateLocale)}
                        </span>
                        {task.noteCount > 0 && (
                          <span className={styles.metaIcon} title={t.taskBoard.notesCount(task.noteCount)}>
                            <MessageIcon size={13} />
                            {task.noteCount}
                          </span>
                        )}
                      </span>
                    </button>
                    {task.canWork && (
                      <select
                        className={styles.cardStatus}
                        aria-label={t.taskBoard.changeStatus(task.title)}
                        value={task.status}
                        disabled={busyIds.includes(task.taskId)}
                        onChange={(event) => void changeStatus(task, event.target.value as TaskStatus)}
                      >
                        {TASK_STATUSES.map((option) => (
                          <option key={option} value={option}>
                            {t.taskStatus[option]}
                          </option>
                        ))}
                      </select>
                    )}
                  </article>
                ))}
                {status === "Completed" && column.length > COMPLETED_PREVIEW && (
                  <button type="button" className={styles.moreButton} onClick={() => setShowAllDone(!showAllDone)}>
                    {showAllDone ? t.taskBoard.showRecent : t.taskBoard.showAll(column.length)}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {openTask && (
        <TaskPanel
          key={openTask.taskId}
          task={openTask}
          timeZone={timeZone}
          isScoped={isScoped}
          busy={busyIds.includes(openTask.taskId)}
          onStatusChange={changeStatus}
          onNotesChange={(noteCount) => update({ ...openTask, noteCount })}
          onClose={close}
        />
      )}
    </section>
  );
}
