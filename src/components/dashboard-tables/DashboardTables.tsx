"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { type Dictionary } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import type { DeveloperDelayRisk, DeveloperWorkload, ProjectHealth } from "@/types";

const HIGH_WORKLOAD_TASKS = 5;

function getColumns(t: Dictionary) {
  const labels = t.dashboard;
  const date = (value: string | null) => formatDate(value, t.dateLocale);

  const workload: TableColumn<DeveloperWorkload>[] = [
    { key: "developerName", label: labels.developer, sortable: true },
    { key: "openTasksCount", label: labels.openTasksColumn, sortable: true },
    { key: "averageEstimatedComplexity", label: labels.averageComplexity, sortable: true },
  ];

  const projects: TableColumn<ProjectHealth>[] = [
    { key: "name", label: labels.project, sortable: true },
    { key: "clientName", label: labels.client, sortable: true },
    { key: "totalTasks", label: labels.totalTasksColumn, sortable: true },
    { key: "openTasks", label: labels.open, sortable: true },
    { key: "completedTasks", label: labels.completed, sortable: true },
  ];

  const risk: TableColumn<DeveloperDelayRisk>[] = [
    { key: "developerName", label: labels.developer, sortable: true },
    { key: "openTasksCount", label: labels.openTasksColumn, sortable: true },
    { key: "avgDelayDays", label: labels.averageDelay, sortable: true },
    { key: "nearestDueDate", label: labels.nearestDue, render: (row) => date(row.nearestDueDate) },
    { key: "latestDueDate", label: labels.latestDue, render: (row) => date(row.latestDueDate) },
    {
      key: "predictedCompletionDate",
      label: labels.predictedCompletion,
      render: (row) => date(row.predictedCompletionDate),
    },
    {
      key: "highRiskFlag",
      label: labels.riskLevel,
      sortable: true,
      render: (row) => (row.highRiskFlag ? labels.highRisk : labels.lowRisk),
    },
  ];

  return { workload, projects, risk };
}

interface DashboardTablesProps {
  workload: DeveloperWorkload[];
  projects: ProjectHealth[];
  delayRisk: DeveloperDelayRisk[];
}

export function DashboardTables({ workload, projects, delayRisk }: DashboardTablesProps) {
  const router = useRouter();
  const { t } = useI18n();
  const columns = useMemo(() => getColumns(t), [t]);
  const highRiskCount = delayRisk.filter((row) => row.highRiskFlag === 1).length;

  return (
    <>
      <DataTable
        title={t.dashboard.workloadTitle}
        subtitle={t.dashboard.developersCount(workload.length)}
        columns={columns.workload}
        data={workload}
        getRowKey={(row) => row.developerId}
        isHighlighted={(row) => row.openTasksCount >= HIGH_WORKLOAD_TASKS}
      />
      <DataTable
        title={t.dashboard.projectHealthTitle}
        subtitle={t.dashboard.projectsCount(projects.length)}
        columns={columns.projects}
        data={projects}
        getRowKey={(row) => row.projectId}
        isHighlighted={(row) => row.openTasks > row.completedTasks}
        onRowClick={(row) => router.push(`/projects/${row.projectId}`)}
      />
      <DataTable
        title={t.dashboard.delayRiskTitle}
        subtitle={t.dashboard.highRiskCount(highRiskCount)}
        columns={columns.risk}
        data={delayRisk}
        getRowKey={(row) => row.developerId}
        isHighlighted={(row) => row.highRiskFlag === 1}
      />
    </>
  );
}
