import Link from "next/link";
import { AlertIcon, ArrowRightIcon, BoardIcon, CheckIcon, ClockIcon } from "@/components/icons";
import { StatusBadge } from "@/components/project-tasks/TaskBadges";
import { getDictionary } from "@/i18n/server";
import { formatDate } from "@/lib/dates";
import type { BoardTask } from "@/lib/task-activity";
import type { ProjectHealth } from "@/types";
import pageStyles from "@/app/(app)/dashboard/page.module.scss";
import styles from "./MemberDashboard.module.scss";

const UPCOMING_LIMIT = 8;

export interface MemberProject extends ProjectHealth {
  teammates: string[];
}

interface MemberDashboardProps {
  firstName: string;
  tasks: BoardTask[];
  projects: MemberProject[];
}

export async function MemberDashboard({ firstName, tasks, projects }: MemberDashboardProps) {
  const t = await getDictionary();
  const open = tasks.filter((task) => task.status !== "Completed");
  const upcoming = open.slice(0, UPCOMING_LIMIT);

  const stats = [
    { label: t.memberDashboard.myTasks, value: tasks.length, icon: <CheckIcon size={22} />, color: pageStyles.statIconBlue },
    {
      label: t.memberDashboard.inProgress,
      value: tasks.filter((task) => task.status === "InProgress").length,
      icon: <ClockIcon size={22} />,
      color: pageStyles.statIconYellow,
    },
    {
      label: t.memberDashboard.blocked,
      value: tasks.filter((task) => task.status === "Blocked").length,
      icon: <AlertIcon size={22} />,
      color: pageStyles.statIconRed,
    },
    {
      label: t.memberDashboard.overdue,
      value: tasks.filter((task) => task.isOverdue).length,
      icon: <AlertIcon size={22} />,
      color: pageStyles.statIconRed,
    },
  ];

  return (
    <section className={pageStyles.dashboard}>
      <div className={pageStyles.dashboardHeader}>
        <div>
          <h1 className={pageStyles.dashboardTitle}>{t.memberDashboard.greeting(firstName)}</h1>
          <p className={pageStyles.dashboardSubtitle}>{t.memberDashboard.subtitle}</p>
        </div>
        <Link href="/tasks" className={styles.primaryLink}>
          <BoardIcon size={16} />
          {t.memberDashboard.openBoard}
        </Link>
      </div>

      <div className={pageStyles.statsGrid}>
        {stats.map((stat) => (
          <div key={stat.label} className={pageStyles.statCard}>
            <div className={`${pageStyles.statIcon} ${stat.color}`}>{stat.icon}</div>
            <div className={pageStyles.statInfo}>
              <span className={pageStyles.statValue}>{stat.value}</span>
              <span className={pageStyles.statLabel}>{stat.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.columns}>
        <section className={styles.panel}>
          <header className={styles.panelHeader}>
            <h2>{t.memberDashboard.upcomingTitle}</h2>
            <span>{t.memberDashboard.openCount(open.length)}</span>
          </header>
          {upcoming.length === 0 ? (
            <p className={styles.empty}>{t.memberDashboard.noOpenTasks}</p>
          ) : (
            <ul className={styles.taskList}>
              {upcoming.map((task) => (
                <li key={task.taskId}>
                  <Link href={`/tasks?task=${task.taskId}`} className={styles.taskRow}>
                    <span className={styles.taskMain}>
                      <strong>{task.title}</strong>
                      <small>{task.projectName}</small>
                    </span>
                    <span className={`${styles.due} ${task.isOverdue ? styles.dueLate : ""}`}>
                      {task.isOverdue ? t.memberDashboard.overdueSince(formatDate(task.dueDate, t.dateLocale)) : formatDate(task.dueDate, t.dateLocale)}
                    </span>
                    <StatusBadge status={task.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {open.length > upcoming.length && (
            <Link href="/tasks" className={styles.moreLink}>
              {t.memberDashboard.seeAll}
              <ArrowRightIcon size={14} />
            </Link>
          )}
        </section>

        <section className={styles.panel}>
          <header className={styles.panelHeader}>
            <h2>{t.memberDashboard.projectsTitle}</h2>
            <span>{t.dashboard.projectsCount(projects.length)}</span>
          </header>
          {projects.length === 0 ? (
            <p className={styles.empty}>{t.memberDashboard.noProjects}</p>
          ) : (
            <ul className={styles.projectList}>
              {projects.map((project) => {
                const percent = project.totalTasks ? Math.round((project.completedTasks / project.totalTasks) * 100) : 0;
                return (
                  <li key={project.projectId}>
                    <Link href={`/projects/${project.projectId}`} className={styles.projectCard}>
                      <span className={styles.projectTop}>
                        <strong>{project.name}</strong>
                        <small>{project.clientName}</small>
                      </span>
                      <span className={styles.progress}>
                        <span className={styles.progressTrack}>
                          <span style={{ width: `${percent}%` }} />
                        </span>
                        <small>{t.memberDashboard.myProgress(project.completedTasks, project.totalTasks)}</small>
                      </span>
                      <span className={styles.teammates}>
                        {project.teammates.length === 0
                          ? t.memberDashboard.workingAlone
                          : t.memberDashboard.teammates(project.teammates.join(", "))}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
