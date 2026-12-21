"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { BriefcaseIcon, CalendarIcon, ChevronDownIcon, FilterIcon, PlusIcon, SearchIcon, TeamIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { PROJECT_STATUSES, type ProjectHealth } from "@/types";
import { ProjectFormModal } from "./ProjectFormModal";
import { ProjectStatusBadge } from "./ProjectStatusBadge";
import styles from "./Projects.module.scss";

interface ProjectListProps {
  projects: ProjectHealth[];
  canManage: boolean;
  isScoped: boolean;
  today: string;
}

export function ProjectList({ projects, canManage, isScoped, today }: ProjectListProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const closeForm = useCallback(() => setIsCreating(false), []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter(
      (project) =>
        `${project.name} ${project.clientName}`.toLowerCase().includes(query) && (!status || project.status === status),
    );
  }, [projects, search, status]);

  return (
    <section className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>{t.projects.title}</h1>
          <p className={ui.subtitle}>{isScoped ? t.projects.subtitleScoped : t.projects.subtitle}</p>
        </div>
        {canManage && (
          <button type="button" className={ui.primaryButton} onClick={() => setIsCreating(true)}>
            <PlusIcon size={16} />
            {t.projects.newProject}
          </button>
        )}
      </div>

      <div className={ui.filters}>
        <div className={ui.searchBox}>
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder={t.projects.searchPlaceholder}
            aria-label={t.projects.searchLabel}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className={ui.filterGroup}>
          <FilterIcon size={14} />
          <select aria-label={t.projects.filterByStatus} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">{t.projects.allStatuses}</option>
            {PROJECT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {t.projectStatus[item]}
              </option>
            ))}
          </select>
          <ChevronDownIcon size={14} className={ui.chevron} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={styles.empty}>{projects.length === 0 && isScoped ? t.projects.emptyScoped : t.projects.empty}</div>
      ) : (
        <div className={styles.grid}>
          {filtered.map((project) => {
            const percent = project.totalTasks ? Math.round((project.completedTasks / project.totalTasks) * 100) : 0;
            return (
              <Link key={project.projectId} href={`/projects/${project.projectId}`} className={styles.card}>
                <div className={styles.cardTop}>
                  <ProjectStatusBadge status={project.status} />
                  <span className={styles.openCount}>{t.projects.openCount(project.openTasks)}</span>
                </div>
                <h2 className={styles.cardTitle}>{project.name}</h2>
                <span className={styles.cardMeta}>
                  <BriefcaseIcon size={13} />
                  {project.clientName}
                </span>
                <span className={styles.cardMeta}>
                  <CalendarIcon size={13} />
                  {formatDate(project.startDate, t.dateLocale)} – {formatDate(project.endDate, t.dateLocale)}
                </span>
                <div className={styles.progress}>
                  <div className={styles.progressTrack}>
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <span>{t.projects.progress(project.completedTasks, project.totalTasks)}</span>
                </div>
                <span className={styles.cardFooter}>
                  <TeamIcon size={14} />
                  {t.projects.membersCount(project.memberCount)}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {isCreating && <ProjectFormModal project={null} today={today} onClose={closeForm} />}
    </section>
  );
}
