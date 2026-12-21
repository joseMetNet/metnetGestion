"use client";

import { useCallback, useState, type ReactNode } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { PlusIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { BILLABLE_CONTRACT_STATUSES, formatMoney, type BillingStatement, type Contract } from "@/lib/finance";
import { DirectionBadge, StatementStatusBadge } from "./FinanceBadges";
import styles from "./Finance.module.scss";
import { StatementFormModal } from "./StatementFormModal";
import { StatementModal } from "./StatementModal";

interface StatementsTableProps {
  statements: BillingStatement[];
  contracts: Contract[];
  canEdit: boolean;
  today: string;
  defaultContractId?: number;
  toolbar?: ReactNode;
  emptyMessage: string;
  pageSize?: number;
  hideParty?: boolean;
}

type Dialog = { kind: "view" | "edit"; statementId: number } | { kind: "create" } | null;

export function StatementsTable({
  statements,
  contracts,
  canEdit,
  today,
  defaultContractId,
  toolbar,
  emptyMessage,
  pageSize = 10,
  hideParty = false,
}: StatementsTableProps) {
  const { t } = useI18n();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = useCallback(() => setDialog(null), []);
  const selected = dialog && dialog.kind !== "create" ? statements.find((item) => item.statementId === dialog.statementId) : null;
  const date = (value: string) => formatDate(value, t.dateLocale);
  const billableContracts = contracts.filter((contract) => BILLABLE_CONTRACT_STATUSES.includes(contract.status));

  const allColumns: TableColumn<BillingStatement>[] = [
    {
      key: "statementNumber",
      label: t.finance.columns.number,
      sortable: true,
      render: (row) => <span className={styles.mono}>{row.statementNumber}</span>,
    },
    {
      key: "partyName",
      label: t.finance.columns.party,
      sortable: true,
      render: (row) => (
        <span className={styles.party}>
          <span className={styles.partyName}>{row.partyName}</span>
          <span className={styles.partyMeta}>
            <DirectionBadge partyType={row.partyType} /> {row.contractNumber}
          </span>
        </span>
      ),
    },
    {
      key: "concept",
      label: t.finance.columns.concept,
      render: (row) => (
        <span className={styles.truncate} title={row.concept}>
          {row.concept}
        </span>
      ),
    },
    { key: "dueDate", label: t.finance.columns.dueDate, sortable: true, render: (row) => date(row.dueDate) },
    {
      key: "amount",
      label: t.finance.columns.amount,
      sortable: true,
      render: (row) => <span className={styles.money}>{formatMoney(row.amount, row.currency, t.dateLocale)}</span>,
    },
    {
      key: "status",
      label: t.finance.columns.status,
      sortable: true,
      render: (row) => <StatementStatusBadge status={row.status} isOverdue={row.isOverdue} />,
    },
  ];

  const columns = hideParty ? allColumns.filter((column) => column.key !== "partyName") : allColumns;

  return (
    <>
      {(toolbar || canEdit) && (
        <div className={styles.toolbar}>
          {toolbar ?? <span />}
          {canEdit && (
            <button type="button" className={ui.primaryButton} onClick={() => setDialog({ kind: "create" })}>
              <PlusIcon size={16} />
              {t.finance.newStatement}
            </button>
          )}
        </div>
      )}

      <DataTable
        columns={columns}
        data={statements}
        getRowKey={(row) => row.statementId}
        pageSize={pageSize}
        emptyMessage={emptyMessage}
        isHighlighted={(row) => row.isOverdue}
        onRowClick={(row) => setDialog({ kind: "view", statementId: row.statementId })}
      />

      {dialog?.kind === "create" && (
        <StatementFormModal
          statement={null}
          contracts={billableContracts}
          defaultContractId={defaultContractId}
          today={today}
          onClose={close}
        />
      )}
      {dialog?.kind === "view" && selected && (
        <StatementModal
          statement={selected}
          canEdit={canEdit}
          today={today}
          onEdit={() => setDialog({ kind: "edit", statementId: selected.statementId })}
          onClose={close}
        />
      )}
      {dialog?.kind === "edit" && selected && (
        <StatementFormModal statement={selected} contracts={contracts} today={today} onClose={close} />
      )}
    </>
  );
}
