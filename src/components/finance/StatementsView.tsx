"use client";

import { useMemo, useState } from "react";
import { ChevronDownIcon, FilterIcon, SearchIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { CURRENCIES, formatMoney, PARTY_TYPES, STATEMENT_STATUSES, type BillingStatement, type Contract } from "@/lib/finance";
import styles from "./Finance.module.scss";
import { StatementsTable } from "./StatementsTable";

interface StatementsViewProps {
  statements: BillingStatement[];
  contracts: Contract[];
  canEdit: boolean;
  today: string;
}

const OVERDUE = "Overdue";

export function StatementsView({ statements, contracts, canEdit, today }: StatementsViewProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState("");
  const [status, setStatus] = useState("");

  const totals = (items: BillingStatement[]) => {
    const lines = CURRENCIES.map((currency) => ({
      currency,
      amount: items.filter((item) => item.currency === currency).reduce((sum, item) => sum + item.amount, 0),
    })).filter((line) => line.amount > 0);
    return lines.length ? lines.map((line) => formatMoney(line.amount, line.currency, t.dateLocale)) : null;
  };

  const pending = statements.filter((item) => item.status === "Pending");
  const overdue = pending.filter((item) => item.isOverdue);
  const cards = [
    {
      label: t.finance.receivable,
      lines: totals(pending.filter((item) => item.partyType === "Company")),
      hint: t.finance.receivableHint,
      accent: styles.accentReceivable,
    },
    {
      label: t.finance.payable,
      lines: totals(pending.filter((item) => item.partyType === "Developer")),
      hint: t.finance.payableHint,
      accent: styles.accentPayable,
    },
    { label: t.finance.overdue, lines: totals(overdue), hint: t.finance.overdueHint(overdue.length), accent: styles.accentOverdue },
    {
      label: t.finance.activeContracts,
      lines: [String(contracts.filter((item) => item.status === "Active").length)],
      hint: t.finance.tabs.contracts,
      accent: styles.accentNeutral,
    },
  ];

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return statements.filter(
      (item) =>
        `${item.statementNumber} ${item.partyName} ${item.concept} ${item.contractNumber}`.toLowerCase().includes(query) &&
        (!direction || item.partyType === direction) &&
        (!status || (status === OVERDUE ? item.isOverdue : item.status === status)),
    );
  }, [statements, search, direction, status]);

  return (
    <>
      <div className={styles.summary}>
        {cards.map((card) => (
          <div key={card.label} className={`${styles.summaryCard} ${card.accent}`}>
            <span className={styles.summaryLabel}>{card.label}</span>
            {card.lines ? (
              card.lines.map((line) => (
                <span key={line} className={styles.summaryValue}>
                  {line}
                </span>
              ))
            ) : (
              <span className={styles.summaryValue}>{t.finance.nothingPending}</span>
            )}
            <span className={styles.summaryHint}>{card.hint}</span>
          </div>
        ))}
      </div>

      <StatementsTable
        statements={filtered}
        contracts={contracts}
        canEdit={canEdit}
        today={today}
        emptyMessage={t.finance.emptyStatements}
        toolbar={
          <div className={ui.filters}>
            <div className={ui.searchBox}>
              <SearchIcon size={16} />
              <input
                type="search"
                placeholder={t.finance.searchStatements}
                aria-label={t.finance.searchStatements}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className={ui.filterGroup}>
              <FilterIcon size={14} />
              <select aria-label={t.finance.filterDirection} value={direction} onChange={(event) => setDirection(event.target.value)}>
                <option value="">{t.finance.allDirections}</option>
                {PARTY_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {t.direction[item]}
                  </option>
                ))}
              </select>
              <ChevronDownIcon size={14} className={ui.chevron} />
            </div>
            <div className={ui.filterGroup}>
              <FilterIcon size={14} />
              <select aria-label={t.finance.filterStatus} value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">{t.finance.allStatuses}</option>
                {STATEMENT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {t.statementStatus[item]}
                  </option>
                ))}
                <option value={OVERDUE}>{t.finance.overdue}</option>
              </select>
              <ChevronDownIcon size={14} className={ui.chevron} />
            </div>
          </div>
        }
      />
    </>
  );
}
