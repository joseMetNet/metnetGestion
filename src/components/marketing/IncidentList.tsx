"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ChevronDownIcon, FilterIcon, ImageIcon, PlusIcon, ProjectIcon, SearchIcon, UserIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { INCIDENT_STATUSES, TASK_PRIORITIES, type Incident, type IncidentStatus } from "@/types";
import { IncidentPriorityBadge, IncidentStatusBadge } from "./IncidentBadges";
import { IncidentFormModal, type ProjectOption } from "./IncidentFormModal";
import styles from "./Marketing.module.scss";

interface IncidentListProps {
  incidents: Incident[];
  projects: ProjectOption[];
  canCreate: boolean;
  currentUserId: number;
  timeZone: string;
}

const statStyles: Record<IncidentStatus, string> = {
  Open: styles.statOpen,
  InProgress: styles.statInProgress,
  Resolved: styles.statResolved,
};

export function IncidentList({ incidents, projects, canCreate, currentUserId, timeZone }: IncidentListProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const closeForm = useCallback(() => setIsCreating(false), []);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        INCIDENT_STATUSES.map((item) => [item, incidents.filter((incident) => incident.status === item).length]),
      ) as Record<IncidentStatus, number>,
    [incidents],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return incidents.filter(
      (incident) =>
        `${incident.title} ${incident.projectName ?? ""} ${incident.createdByName}`.toLowerCase().includes(query) &&
        (!status || incident.status === status) &&
        (!priority || incident.priority === priority) &&
        (!onlyMine || incident.createdBy === currentUserId),
    );
  }, [incidents, search, status, priority, onlyMine, currentUserId]);

  return (
    <section className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>{t.marketing.title}</h1>
          <p className={ui.subtitle}>{t.marketing.subtitle}</p>
        </div>
        {canCreate && (
          <button type="button" className={ui.primaryButton} onClick={() => setIsCreating(true)}>
            <PlusIcon size={16} />
            {t.marketing.newIncident}
          </button>
        )}
      </div>

      <div className={styles.stats}>
        {INCIDENT_STATUSES.map((item) => (
          <button
            key={item}
            type="button"
            className={`${styles.stat} ${statStyles[item]} ${status === item ? styles.statSelected : ""}`}
            aria-pressed={status === item}
            onClick={() => setStatus(status === item ? "" : item)}
          >
            <span className={styles.statValue}>{counts[item]}</span>
            <span className={styles.statLabel}>{t.marketing.stats[item]}</span>
          </button>
        ))}
      </div>

      <div className={ui.filters}>
        <div className={ui.searchBox}>
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder={t.marketing.searchPlaceholder}
            aria-label={t.marketing.searchLabel}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className={ui.filterGroup}>
          <FilterIcon size={14} />
          <select aria-label={t.marketing.filterByStatus} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">{t.marketing.allStatuses}</option>
            {INCIDENT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {t.incidentStatus[item]}
              </option>
            ))}
          </select>
          <ChevronDownIcon size={14} className={ui.chevron} />
        </div>
        <div className={ui.filterGroup}>
          <FilterIcon size={14} />
          <select aria-label={t.marketing.filterByPriority} value={priority} onChange={(event) => setPriority(event.target.value)}>
            <option value="">{t.marketing.allPriorities}</option>
            {TASK_PRIORITIES.map((item) => (
              <option key={item} value={item}>
                {t.taskPriority[item]}
              </option>
            ))}
          </select>
          <ChevronDownIcon size={14} className={ui.chevron} />
        </div>
        <label className={styles.toggle}>
          <input type="checkbox" checked={onlyMine} onChange={(event) => setOnlyMine(event.target.checked)} />
          {t.marketing.onlyMine}
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className={styles.empty}>{incidents.length === 0 ? t.marketing.emptyAll : t.marketing.empty}</div>
      ) : (
        <div className={styles.grid}>
          {filtered.map((incident) => (
            <Link key={incident.incidentId} href={`/marketing/${incident.incidentId}`} className={styles.card}>
              <div className={styles.cover}>
                {incident.coverImageId ? (
                  <Image
                    src={`/api/marketing/incidents/${incident.incidentId}/images/${incident.coverImageId}`}
                    alt=""
                    fill
                    sizes="(max-width: 700px) 100vw, 320px"
                    unoptimized
                  />
                ) : (
                  <span className={styles.coverEmpty}>
                    <ImageIcon size={28} />
                    {t.marketing.noImages}
                  </span>
                )}
                {incident.imageCount > 1 && <span className={styles.coverCount}>{t.marketing.imagesCount(incident.imageCount)}</span>}
              </div>
              <div className={styles.cardBody}>
                <div className={styles.cardTop}>
                  <IncidentStatusBadge status={incident.status} />
                  <IncidentPriorityBadge priority={incident.priority} />
                </div>
                <h2 className={styles.cardTitle}>{incident.title}</h2>
                <span className={styles.cardMeta}>
                  <ProjectIcon size={13} />
                  {incident.projectName ?? t.marketing.noProject}
                </span>
                <span className={styles.cardMeta}>
                  <UserIcon size={13} />
                  {incident.createdByName} · {formatDate(incident.createdAt, t.dateLocale, timeZone)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {isCreating && <IncidentFormModal incident={null} projects={projects} onClose={closeForm} />}
    </section>
  );
}
