"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./DataTable.module.scss";

export interface TableColumn<Row> {
  key: keyof Row & string;
  label: string;
  sortable?: boolean;
  render?: (row: Row) => ReactNode;
}

interface DataTableProps<Row> {
  columns: TableColumn<Row>[];
  data: Row[];
  getRowKey: (row: Row) => number;
  title?: string;
  subtitle?: string;
  pageSize?: number;
  isHighlighted?: (row: Row) => boolean;
  onRowClick?: (row: Row) => void;
  emptyMessage?: string;
}

interface Sort<Row> {
  key: keyof Row & string;
  direction: "asc" | "desc";
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""), "en", { sensitivity: "base" });
}

export function DataTable<Row extends object>({
  columns,
  data,
  getRowKey,
  title,
  subtitle,
  pageSize = 5,
  isHighlighted,
  onRowClick,
  emptyMessage,
}: DataTableProps<Row>) {
  const { t } = useI18n();
  const [sort, setSort] = useState<Sort<Row> | null>(null);
  const [requestedPage, setRequestedPage] = useState(1);

  const sortedData = useMemo(() => {
    if (!sort) return data;
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...data].sort((a, b) => sign * compare(a[sort.key], b[sort.key]));
  }, [data, sort]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  // Filtering can leave fewer pages than the one requested.
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;
  const rows = sortedData.slice(start, start + pageSize);

  function toggleSort(key: Sort<Row>["key"]) {
    setSort((current) => ({
      key,
      direction: current?.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
    setRequestedPage(1);
  }

  function rowClassName(row: Row) {
    return [onRowClick && styles.clickable, isHighlighted?.(row) && styles.highlighted].filter(Boolean).join(" ");
  }

  return (
    <section className={styles.tableContainer}>
      {title && (
        <div className={styles.tableHeader}>
          <h2 className={styles.tableTitle}>{title}</h2>
          <span className={styles.tableSubtitle}>{subtitle}</span>
        </div>
      )}

      <div className={styles.tableWrapper}>
        <table>
          <thead>
            <tr>
              {columns.map((column) => {
                if (!column.sortable) return <th key={column.key}>{column.label}</th>;
                const direction = sort?.key === column.key ? sort.direction : null;
                return (
                  <th
                    key={column.key}
                    aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}
                  >
                    <button type="button" className={styles.sortButton} onClick={() => toggleSort(column.key)}>
                      {column.label}
                      <span className={styles.sortIcon} aria-hidden="true">
                        {direction ? (direction === "asc" ? "↑" : "↓") : "↕"}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={getRowKey(row)}
                className={rowClassName(row)}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={() => onRowClick?.(row)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") onRowClick?.(row);
                }}
              >
                {columns.map((column) => (
                  <td key={column.key}>{column.render ? column.render(row) : String(row[column.key] ?? "—")}</td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className={styles.emptyState}>
                  {emptyMessage ?? t.table.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>
            {t.table.showing(start + 1, start + rows.length, sortedData.length)}
          </span>
          <div className={styles.paginationControls}>
            <button type="button" aria-label={t.table.previousPage} disabled={page === 1} onClick={() => setRequestedPage(page - 1)}>
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
              <button
                key={number}
                type="button"
                className={number === page ? styles.active : undefined}
                aria-current={number === page ? "page" : undefined}
                onClick={() => setRequestedPage(number)}
              >
                {number}
              </button>
            ))}
            <button type="button" aria-label={t.table.nextPage} disabled={page === totalPages} onClick={() => setRequestedPage(page + 1)}>
              ›
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
