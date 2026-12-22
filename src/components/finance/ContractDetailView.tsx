"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { DeleteButton } from "@/components/delete-button/DeleteButton";
import { ChevronLeftIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { formatMoney, type BillingStatement, type Contract } from "@/lib/finance";
import { ContractFormModal, type ContractFormOptions } from "./ContractFormModal";
import { DocumentField } from "./DocumentField";
import { ContractStatusBadge, DirectionBadge } from "./FinanceBadges";
import styles from "./Finance.module.scss";
import { StatementsTable } from "./StatementsTable";

interface ContractDetailViewProps {
  contract: Contract;
  statements: BillingStatement[];
  options: ContractFormOptions;
  canEdit: boolean;
  today: string;
}

export function ContractDetailView({ contract, statements, options, canEdit, today }: ContractDetailViewProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const close = useCallback(() => setIsEditing(false), []);
  const money = (amount: number) => formatMoney(amount, contract.currency, t.dateLocale);
  const date = (value: string | null) => formatDate(value, t.dateLocale);
  const isMonthly = contract.paymentTerms === "Monthly";
  const percent = isMonthly ? 0 : Math.min(100, Math.round((contract.billedAmount / contract.amount) * 100));

  return (
    <>
      <div className={styles.detailTop}>
        <Link href="/finance/contracts" className={styles.backLink}>
          <ChevronLeftIcon size={14} />
          {t.finance.allContracts}
        </Link>
        <div className={styles.detailActions}>
          {canEdit && (
            <button type="button" className={ui.secondaryButton} onClick={() => setIsEditing(true)}>
              {t.finance.editContract}
            </button>
          )}
          <DeleteButton
            url={`/api/finance/contracts/${contract.contractId}`}
            title={t.deletion.contractTitle}
            message={t.deletion.contractText(contract.contractNumber)}
            onDeleted={() => {
              router.push("/finance/contracts");
              router.refresh();
            }}
          />
        </div>
      </div>

      <section className={styles.panel}>
        <div className={styles.contractHeading}>
          <span className={styles.mono}>{contract.contractNumber}</span>
          <h2>{contract.title}</h2>
          <ContractStatusBadge status={contract.status} />
          <DirectionBadge partyType={contract.partyType} />
        </div>
        <dl className={styles.details}>
          <div>
            <dt>{t.partyType[contract.partyType]}</dt>
            <dd>{contract.partyName}</dd>
          </div>
          <div>
            <dt>{t.finance.project}</dt>
            <dd>{contract.projectName ?? t.finance.noProject}</dd>
          </div>
          <div>
            <dt>{t.finance.amount}</dt>
            <dd>
              {money(contract.amount)} · {t.paymentTerms[contract.paymentTerms]}
            </dd>
          </div>
          <div>
            <dt>{t.finance.columns.validity}</dt>
            <dd>
              {date(contract.startDate)} – {contract.endDate ? date(contract.endDate) : t.finance.noEndDate}
            </dd>
          </div>
          {contract.description && (
            <div className={styles.detailsWide}>
              <dt>{t.finance.description}</dt>
              <dd>{contract.description}</dd>
            </div>
          )}
        </dl>
        <div className={ui.field}>
          <span className={styles.panelTitle}>{t.finance.document}</span>
          <DocumentField url={`/api/finance/contracts/${contract.contractId}/document`} document={contract.document} canEdit={canEdit} />
        </div>
      </section>

      <section className={styles.panel} aria-labelledby="contract-billing">
        <div className={styles.panelHeader}>
          <h2 id="contract-billing" className={styles.panelTitle}>
            {t.finance.billing}
          </h2>
        </div>
        <div className={styles.billingMeter}>
          {!isMonthly && (
            <span className={styles.meterTrack}>
              <span style={{ width: `${percent}%` }} />
            </span>
          )}
          <div className={styles.billingFigures}>
            <span>
              {isMonthly
                ? t.finance.monthlyBilling(money(contract.billedAmount))
                : t.finance.billedOf(money(contract.billedAmount), money(contract.amount))}
            </span>
            <span>{t.finance.paidAmount(money(contract.paidAmount))}</span>
          </div>
        </div>
        <StatementsTable
          statements={statements}
          contracts={[contract]}
          canEdit={canEdit}
          today={today}
          defaultContractId={contract.contractId}
          emptyMessage={t.finance.noStatements}
          pageSize={8}
          hideParty
        />
      </section>

      {isEditing && <ContractFormModal contract={contract} options={options} today={today} onClose={close} />}
    </>
  );
}
