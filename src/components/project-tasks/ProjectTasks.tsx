"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { DeleteButton } from "@/components/delete-button/DeleteButton";
import {
  BriefcaseIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  FilterIcon,
  PlusIcon,
  ProjectIcon,
  SearchIcon,
} from "@/components/icons";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import projectStyles from "@/components/projects/Projects.module.scss";
import { ProjectStatusBadge } from "@/components/projects/ProjectStatusBadge";
import ui from "@/components/ui/ui.module.scss";
import { TaskStatusChart } from "@/components/task-status-chart/TaskStatusChart";
import type { Dictionary } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { TASK_STATUSES, type ProjectHealth, type Task } from "@/types";
import styles from "./ProjectTasks.module.scss";
import { PriorityBadge, StatusBadge } from "./TaskBadges";
import { TaskDetail } from "./TaskDetail";

const AVATAR_COLORS = ["#3b82f6", "#8b5cf6", "#f59e0b", "#10b981", "#ef4444", "#06b6d4"];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getColumns(t: Dictionary, today: string, timeZone: string): TableColumn<Task>[] {
  const labels = t.project;

  return [
    {
      key: "title",
      label: labels.task,
      sortable: true,
      render: (task) => <span className={styles.taskTitle}>{task.title}</span>,
    },
    {
      key: "assigneeName",
      label: labels.assigned,
      sortable: true,
      render: ({ assigneeName }) => (
        <div className={styles.assignee}>
          <span
            className={styles.avatar}
            style={{ background: AVATAR_COLORS[assigneeName.charCodeAt(0) % AVATAR_COLORS.length] }}
          >
            {getInitials(assigneeName)}
          </span>
          {assigneeName}
        </div>
      ),
    },
    { key: "status", label: labels.status, sortable: true, render: (task) => <StatusBadge status={task.status} /> },
    {
      key: "priority",
      label: labels.priority,
      sortable: true,
      render: (task) => <PriorityBadge priority={task.priority} />,
    },
    {
      key: "estimatedComplexity",
      label: labels.complexity,
      sortable: true,
      render: ({ estimatedComplexity }) => (
        <div className={styles.complexity} role="img" aria-label={labels.complexityOutOf(estimatedComplexity)}>
          {[1, 2, 3, 4, 5].map((level) => (
            <span
              key={level}
              className={`${styles.complexityDot} ${level <= estimatedComplexity ? styles.active : ""}`}
            />
          ))}
        </div>
      ),
    },
    {
      key: "createdAt",
      label: labels.createdAt,
      sortable: true,
      render: (task) => formatDate(task.createdAt, t.dateLocale, timeZone),
    },
    {
      key: "dueDate",
      label: labels.dueDate,
      sortable: true,
      render: (task) => {
        const isOverdue = task.status !== "Completed" && task.dueDate < today;
        return (
          <span className={`${styles.dueDate} ${isOverdue ? styles.overdue : ""}`}>{formatDate(task.dueDate, t.dateLocale)}</span>
        );
      },
    },
  ];
}

interface ProjectTasksProps {
  project: ProjectHealth;
  tasks: Task[];
  today: string;
  timeZone: string;
  canManage: boolean;
  canCreateTasks: boolean;
  teamPanel: ReactNode;
}

export function ProjectTasks({
  project,
  tasks,
  today,
  timeZone,
  canManage,
  canCreateTasks,
  teamPanel,
}: ProjectTasksProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [assignee, setAssignee] = useState("");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const closeDetail = useCallback(() => setSelectedTask(null), []);
  const [isEditing, setIsEditing] = useState(false);
  const closeEdit = useCallback(() => setIsEditing(false), []);
  const router = useRouter();

  const columns = useMemo(() => getColumns(t, today, timeZone), [t, today, timeZone]);
  const assignees = useMemo(() => [...new Set(tasks.map((task) => task.assigneeName))].sort(), [tasks]);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks.filter(
      (task) =>
        task.title.toLowerCase().includes(query) &&
        (!status || task.status === status) &&
        (!assignee || task.assigneeName === assignee),
    );
  }, [tasks, search, status, assignee]);

  return (
    <>
      <section className={styles.projectTasks}>
        <div className={ui.header}>
          <Link href="/projects" className={projectStyles.backLink}>
            <ChevronLeftIcon size={16} />
            {t.projects.allProjects}
          </Link>
          <div className={projectStyles.headerActions}>
            {canManage && (
              <button type="button" className={ui.secondaryButton} onClick={() => setIsEditing(true)}>
                {t.projects.editProject}
              </button>
            )}
            <DeleteButton
              url={`/api/projects/${project.projectId}`}
              title={t.deletion.projectTitle}
              message={t.deletion.projectText(project.name)}
              onDeleted={() => {
                router.push("/projects");
                router.refresh();
              }}
            />
            {canCreateTasks && (
              <Link href={`/new-task?projectId=${project.projectId}`} className={ui.primaryButton}>
                <PlusIcon size={16} />
                {t.projects.newTask}
              </Link>
            )}
          </div>
        </div>

        <div className={styles.projectHeader}>
          <div className={styles.projectHeaderLeft}>
            <div className={styles.projectIcon}>
              <ProjectIcon size={22} />
            </div>
            <div>
              <h1 className={styles.projectName}>{project.name}</h1>
              <span className={styles.projectClient}>
                <BriefcaseIcon size={13} />
                {project.clientName}
              </span>
              <span className={styles.projectClient}>
                <ProjectStatusBadge status={project.status} />
                <CalendarIcon size={13} />
                {formatDate(project.startDate, t.dateLocale)} – {formatDate(project.endDate, t.dateLocale)}
              </span>
            </div>
          </div>
          <div className={styles.projectStats}>
            <div className={styles.projectStat}>
              <span className={styles.projectStatValue}>{project.totalTasks}</span>
              <span className={styles.projectStatLabel}>{t.project.totalTasks}</span>
            </div>
            <div className={`${styles.projectStat} ${styles.projectStatGreen}`}>
              <span className={styles.projectStatValue}>{project.completedTasks}</span>
              <span className={styles.projectStatLabel}>{t.project.completed}</span>
            </div>
            <div className={`${styles.projectStat} ${styles.projectStatBlue}`}>
              <span className={styles.projectStatValue}>{project.openTasks}</span>
              <span className={styles.projectStatLabel}>{t.project.open}</span>
            </div>
          </div>
        </div>

        {teamPanel}

        <TaskStatusChart tasks={tasks} />

        <div className={styles.filtersBar}>
          <div className={styles.searchBox}>
            <SearchIcon size={16} />
            <input
              type="search"
              placeholder={t.project.searchPlaceholder}
              aria-label={t.project.searchLabel}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className={styles.filterGroup}>
            <FilterIcon size={14} />
            <select aria-label={t.project.filterByStatus} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">{t.project.allStatuses}</option>
              {TASK_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {t.taskStatus[item]}
                </option>
              ))}
            </select>
            <ChevronDownIcon size={14} className={styles.chevron} />
          </div>

          <div className={styles.filterGroup}>
            <select
              aria-label={t.project.filterByDeveloper}
              value={assignee}
              onChange={(event) => setAssignee(event.target.value)}
            >
              <option value="">{t.project.allDevelopers}</option>
              {assignees.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <ChevronDownIcon size={14} className={styles.chevron} />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filteredTasks}
          getRowKey={(task) => task.taskId}
          pageSize={10}
          onRowClick={setSelectedTask}
        />
      </section>

      {isEditing && <ProjectFormModal project={project} today={today} onClose={closeEdit} />}
      {selectedTask && <TaskDetail task={selectedTask} timeZone={timeZone} onClose={closeDetail} />}
    </>
  );
}
