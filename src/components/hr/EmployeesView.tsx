"use client";

import { useCallback, useMemo, useState } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { ChevronDownIcon, FilterIcon, SearchIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { EMPLOYMENT_TYPES, type Employee } from "@/lib/hr";
import { EmployeeModal } from "./EmployeeModal";
import styles from "./Hr.module.scss";

interface EmployeesViewProps {
  employees: Employee[];
  canEdit: boolean;
  showContracts: boolean;
  timeZone: string;
}

type Row = Employee & { jobTitle: string; employmentType: string; hireDate: string; hasProfile: number };

export function EmployeesView({ employees, canEdit, showContracts, timeZone }: EmployeesViewProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const close = useCallback(() => setSelectedId(null), []);
  const selected = employees.find((item) => item.developerId === selectedId) ?? null;

  const rows = useMemo<Row[]>(
    () =>
      employees.map((employee) => ({
        ...employee,
        jobTitle: employee.profile?.jobTitle ?? "",
        employmentType: employee.profile?.employmentType ?? "",
        hireDate: employee.profile?.hireDate ?? "",
        hasProfile: employee.profile ? 1 : 0,
      })),
    [employees],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter(
      (row) =>
        `${row.fullName} ${row.email} ${row.jobTitle}`.toLowerCase().includes(query) && (!type || row.employmentType === type),
    );
  }, [rows, search, type]);

  const active = employees.filter((item) => item.isActive);
  const stats = [
    { label: t.hr.stats.active, value: active.length, accent: styles.accentActive },
    { label: t.hr.stats.complete, value: active.filter((item) => item.profile).length, accent: styles.accentComplete },
    { label: t.hr.stats.missing, value: active.filter((item) => !item.profile).length, accent: styles.accentMissing },
  ];

  const columns: TableColumn<Row>[] = [
    {
      key: "fullName",
      label: t.hr.columns.name,
      sortable: true,
      render: (row) => (
        <span className={styles.person}>
          <span className={styles.personName}>
            {row.fullName}
            {!row.isActive && <span className={styles.badgeInactive}>{t.hr.inactive}</span>}
          </span>
          <span className={styles.personMeta}>{row.email}</span>
        </span>
      ),
    },
    { key: "jobTitle", label: t.hr.columns.jobTitle, sortable: true, render: (row) => row.jobTitle || t.hr.notSet },
    {
      key: "employmentType",
      label: t.hr.columns.type,
      sortable: true,
      render: (row) => (row.profile ? t.employmentTypes[row.profile.employmentType] : t.hr.notSet),
    },
    {
      key: "hireDate",
      label: t.hr.columns.hireDate,
      sortable: true,
      render: (row) => (row.hireDate ? formatDate(row.hireDate, t.dateLocale) : t.hr.notSet),
    },
    ...(showContracts
      ? [{ key: "activeContracts" as const, label: t.hr.columns.contracts, sortable: true }]
      : []),
    {
      key: "hasProfile",
      label: t.hr.columns.record,
      sortable: true,
      render: (row) => (
        <span className={`${styles.badge} ${row.profile ? styles.badgeComplete : styles.badgeMissing}`}>
          {row.profile ? t.hr.complete : t.hr.noRecord}
        </span>
      ),
    },
  ];

  return (
    <section className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>{t.hr.title}</h1>
          <p className={ui.subtitle}>{t.hr.subtitle}</p>
        </div>
      </div>

      {!canEdit && <div className={ui.notice}>{t.hr.readOnly}</div>}

      <div className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={`${styles.stat} ${stat.accent}`}>
            <span className={styles.statValue}>{stat.value}</span>
            <span className={styles.statLabel}>{stat.label}</span>
          </div>
        ))}
      </div>

      <div className={ui.filters}>
        <div className={ui.searchBox}>
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder={t.hr.search}
            aria-label={t.hr.searchLabel}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className={ui.filterGroup}>
          <FilterIcon size={14} />
          <select aria-label={t.hr.filterType} value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">{t.hr.allTypes}</option>
            {EMPLOYMENT_TYPES.map((item) => (
              <option key={item} value={item}>
                {t.employmentTypes[item]}
              </option>
            ))}
          </select>
          <ChevronDownIcon size={14} className={ui.chevron} />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        getRowKey={(row) => row.developerId}
        pageSize={10}
        emptyMessage={t.hr.empty}
        onRowClick={(row) => setSelectedId(row.developerId)}
      />

      {selected && <EmployeeModal key={selected.developerId} employee={selected} canEdit={canEdit} timeZone={timeZone} onClose={close} />}
    </section>
  );
}
