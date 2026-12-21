"use client";

import { ArcElement, Chart, DoughnutController, Tooltip } from "chart.js";
import { useEffect, useMemo, useRef } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { TASK_STATUSES, type Task, type TaskStatus } from "@/types";
import styles from "./TaskStatusChart.module.scss";

Chart.register(ArcElement, DoughnutController, Tooltip);

const colors: Record<TaskStatus, { background: string; border: string }> = {
  ToDo: { background: "#e0e7ff", border: "#6366f1" },
  InProgress: { background: "#dbeafe", border: "#3b82f6" },
  Blocked: { background: "#fee2e2", border: "#ef4444" },
  Completed: { background: "#dcfce7", border: "#22c55e" },
};

export function TaskStatusChart({ tasks }: { tasks: Task[] }) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tooltip = t.chart.tooltip;

  const summary = useMemo(
    () =>
      TASK_STATUSES.map((status) => ({
        label: t.taskStatus[status],
        count: tasks.filter((task) => task.status === status).length,
        ...colors[status],
      })),
    [tasks, t],
  );

  useEffect(() => {
    if (!canvasRef.current) return;

    const total = summary.reduce((sum, item) => sum + item.count, 0);
    const chart = new Chart(canvasRef.current, {
      type: "doughnut",
      data: {
        labels: summary.map((item) => item.label),
        datasets: [
          {
            data: summary.map((item) => item.count),
            backgroundColor: summary.map((item) => item.background),
            borderColor: summary.map((item) => item.border),
            borderWidth: 2,
            hoverOffset: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "65%",
        plugins: {
          tooltip: {
            callbacks: {
              label: ({ label, parsed }) => tooltip(label, parsed, Math.round((parsed / total) * 100)),
            },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [summary, tooltip]);

  return (
    <div className={styles.chartCard}>
      <h2 className={styles.chartTitle}>{t.chart.title}</h2>
      <div className={styles.chartBody}>
        <div className={styles.chartWrapper}>
          <canvas ref={canvasRef} aria-hidden="true" />
          <div className={styles.chartCenter}>
            <span className={styles.chartTotal}>{tasks.length}</span>
            <span className={styles.chartTotalLabel}>{t.chart.total}</span>
          </div>
        </div>
        <div className={styles.chartLegend}>
          {summary.map((item) => (
            <div key={item.label} className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: item.border }} />
              <span className={styles.legendLabel}>{item.label}</span>
              <span className={styles.legendCount}>{item.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
