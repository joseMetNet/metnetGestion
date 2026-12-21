"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { ChevronDownIcon, FilterIcon, PlusIcon, SearchIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { CONTRACT_STATUSES, formatMoney, PARTY_TYPES, type Contract } from "@/lib/finance";
import { ContractFormModal, type ContractFormOptions } from "./ContractFormModal";
import { ContractStatusBadge, DirectionBadge } from "./FinanceBadges";
import styles from "./Finance.module.scss";

interface ContractsViewProps {
  contracts: Contract[];
  options: ContractFormOptions;
  canEdit: boolean;
  today: string;
}

export function BillingMeter({ contract }: { contract: Contract }) {
  const { t } = useI18n();
  const money = (amount: number) => formatMoney(amount, contract.currency, t.dateLocale);
  if (contract.paymentTerms === "Monthly") {
    return (
      <span className={styles.party}>
        <span className={styles.money}>{money(contract.billedAmount)}</span>
        <span className={styles.partyMeta}>{t.finance.billedToDate}</span>
      </span>
    );
  }
  const percent = Math.min(100, Math.round((contract.billedAmount / contract.amount) * 100));
  return (
    <span className={styles.meter}>
      <span className={styles.meterTrack}>
        <span style={{ width: `${percent}%` }} />
      </span>
      {percent}%
    </span>
  );
}

export function ContractsView({ contracts, options, canEdit, today }: ContractsViewProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [party, setParty] = useState("");
  const [status, setStatus] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const close = useCallback(() => setIsCreating(false), []);
  const date = (value: string | null) => formatDate(value, t.dateLocale);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return contracts.filter(
      (item) =>
        `${item.contractNumber} ${item.partyName} ${item.title} ${item.projectName ?? ""}`.toLowerCase().includes(query) &&
        (!party || item.partyType === party) &&
        (!status || item.status === status),
    );
  }, [contracts, search, party, status]);

  const columns: TableColumn<Contract>[] = [
    {
      key: "contractNumber",
      label: t.finance.columns.number,
      sortable: true,
      render: (row) => (
        <span className={styles.party}>
          <span className={styles.mono}>{row.contractNumber}</span>
          <ContractStatusBadge status={row.status} />
        </span>
      ),
    },
    {
      key: "partyName",
      label: t.finance.columns.party,
      sortable: true,
      render: (row) => (
        <span className={styles.party}>
          <span className={styles.partyName}>{row.partyName}</span>
          <span className={styles.partyMeta}>
            <DirectionBadge partyType={row.partyType} />
          </span>
        </span>
      ),
    },
    {
      key: "title",
      label: t.finance.columns.title,
      sortable: true,
      render: (row) => (
        <span className={styles.party}>
          <span className={styles.truncate}>{row.title}</span>
          {row.projectName && <span className={styles.partyMeta}>{row.projectName}</span>}
        </span>
      ),
    },
    {
      key: "startDate",
      label: t.finance.columns.validity,
      sortable: true,
      render: (row) => (
        <span className={styles.party}>
          <span>{date(row.startDate)}</span>
          <span className={styles.partyMeta}>{row.endDate ? date(row.endDate) : t.finance.noEndDate}</span>
        </span>
      ),
    },
    {
      key: "amount",
      label: t.finance.columns.amount,
      sortable: true,
      render: (row) => (
        <span className={styles.party}>
          <span className={styles.money}>{formatMoney(row.amount, row.currency, t.dateLocale)}</span>
          <span className={styles.partyMeta}>{t.paymentTerms[row.paymentTerms]}</span>
        </span>
      ),
    },
    { key: "billedAmount", label: t.finance.columns.billed, render: (row) => <BillingMeter contract={row} /> },
  ];

  return (
    <>
      <div className={styles.toolbar}>
        <div className={ui.filters}>
          <div className={ui.searchBox}>
            <SearchIcon size={16} />
            <input
              type="search"
              placeholder={t.finance.searchContracts}
              aria-label={t.finance.searchContracts}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className={ui.filterGroup}>
            <FilterIcon size={14} />
            <select aria-label={t.finance.filterParty} value={party} onChange={(event) => setParty(event.target.value)}>
              <option value="">{t.finance.allParties}</option>
              {PARTY_TYPES.map((item) => (
                <option key={item} value={item}>
                  {t.partyType[item]}
                </option>
              ))}
            </select>
            <ChevronDownIcon size={14} className={ui.chevron} />
          </div>
          <div className={ui.filterGroup}>
            <FilterIcon size={14} />
            <select aria-label={t.finance.filterStatus} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">{t.finance.allStatuses}</option>
              {CONTRACT_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {t.contractStatus[item]}
                </option>
              ))}
            </select>
            <ChevronDownIcon size={14} className={ui.chevron} />
          </div>
        </div>
        {canEdit && (
          <button type="button" className={ui.primaryButton} onClick={() => setIsCreating(true)}>
            <PlusIcon size={16} />
            {t.finance.newContract}
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        getRowKey={(row) => row.contractId}
        pageSize={10}
        emptyMessage={t.finance.emptyContracts}
        onRowClick={(row) => router.push(`/finance/contracts/${row.contractId}`)}
      />

      {isCreating && <ContractFormModal contract={null} options={options} today={today} onClose={close} />}
    </>
  );
}
