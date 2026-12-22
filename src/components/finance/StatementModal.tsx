"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeleteButton } from "@/components/delete-button/DeleteButton";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { formatMoney, type BillingStatement, type StatementStatus } from "@/lib/finance";
import { DocumentField } from "./DocumentField";
import { DirectionBadge, StatementStatusBadge } from "./FinanceBadges";
import styles from "./Finance.module.scss";

interface StatementModalProps {
  statement: BillingStatement;
  canEdit: boolean;
  today: string;
  onEdit: () => void;
  onClose: () => void;
}

export function StatementModal({ statement, canEdit, today, onEdit, onClose }: StatementModalProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [isPaying, setIsPaying] = useState(false);
  const [paidAt, setPaidAt] = useState(today);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [fieldError, setFieldError] = useState("");
  const date = (value: string | null) => formatDate(value, t.dateLocale);
  const period =
    statement.periodStart || statement.periodEnd ? `${date(statement.periodStart)} – ${date(statement.periodEnd)}` : t.hr.notSet;

  async function changeStatus(status: StatementStatus) {
    setBusy(true);
    setMessage(null);
    setFieldError("");
    const response = await sendJson(`/api/finance/statements/${statement.statementId}/status`, "PUT", {
      status,
      paidAt: status === "Paid" ? paidAt : null,
      paymentReference: status === "Paid" ? reference : null,
    });
    setBusy(false);
    if (!response.ok) {
      setFieldError(response.fields?.paidAt ?? "");
      return setMessage({ kind: "error", text: response.error ?? t.common.genericError });
    }
    setIsPaying(false);
    setMessage({ kind: "success", text: t.finance.statusUpdated });
    router.refresh();
  }

  return (
    <Modal
      title={t.finance.statementTitle(statement.statementNumber)}
      onClose={onClose}
      wide
      footer={
        <>
          <DeleteButton
            url={`/api/finance/statements/${statement.statementId}`}
            title={t.deletion.statementTitle}
            message={t.deletion.statementText(statement.statementNumber)}
            className={`${ui.dangerButton} ${styles.footerStart}`}
            onDeleted={() => {
              onClose();
              router.refresh();
            }}
          />
          {canEdit && statement.status === "Pending" && (
            <button type="button" className={ui.secondaryButton} onClick={onEdit}>
              {t.finance.edit}
            </button>
          )}
          <button type="button" className={ui.primaryButton} onClick={onClose}>
            {t.finance.close}
          </button>
        </>
      }
    >
      <div className={ui.form}>
        <div className={styles.contractHeading}>
          <StatementStatusBadge status={statement.status} isOverdue={statement.isOverdue} />
          <DirectionBadge partyType={statement.partyType} />
          <span className={styles.money}>{formatMoney(statement.amount, statement.currency, t.dateLocale)}</span>
        </div>

        <dl className={styles.details}>
          <div>
            <dt>{t.finance.columns.party}</dt>
            <dd>
              {statement.partyName} · {t.partyType[statement.partyType]}
            </dd>
          </div>
          <div>
            <dt>{t.finance.contract}</dt>
            <dd>
              <Link href={`/finance/contracts/${statement.contractId}`}>
                {statement.contractNumber} · {statement.contractTitle}
              </Link>
            </dd>
          </div>
          <div>
            <dt>{t.finance.issueDate}</dt>
            <dd>{date(statement.issueDate)}</dd>
          </div>
          <div>
            <dt>{t.finance.dueDate}</dt>
            <dd>{date(statement.dueDate)}</dd>
          </div>
          <div>
            <dt>{t.finance.period}</dt>
            <dd>{period}</dd>
          </div>
          {statement.status === "Paid" && (
            <div>
              <dt>{t.finance.paidAt}</dt>
              <dd>
                {date(statement.paidAt)}
                {statement.paymentReference && ` · ${statement.paymentReference}`}
              </dd>
            </div>
          )}
          <div className={styles.detailsWide}>
            <dt>{t.finance.concept}</dt>
            <dd>{statement.concept}</dd>
          </div>
        </dl>

        <div className={ui.field}>
          <span className={styles.panelTitle}>{t.finance.document}</span>
          <DocumentField
            url={`/api/finance/statements/${statement.statementId}/document`}
            document={statement.document}
            canEdit={canEdit}
          />
        </div>

        {canEdit && (
          <div className={ui.field}>
            <span className={styles.panelTitle}>{t.finance.status}</span>
            {isPaying ? (
              <div className={styles.payForm}>
                <div className={ui.fieldRow}>
                  <div className={ui.field}>
                    <label htmlFor="statement-paidAt">{t.finance.paidAt}</label>
                    <input
                      id="statement-paidAt"
                      type="date"
                      value={paidAt}
                      min={statement.issueDate}
                      max={today}
                      aria-invalid={fieldError ? true : undefined}
                      onChange={(event) => setPaidAt(event.target.value)}
                    />
                    {fieldError && <span className={ui.fieldError}>{fieldError}</span>}
                  </div>
                  <div className={ui.field}>
                    <label htmlFor="statement-reference">
                      {t.finance.paymentReference} ({t.finance.optional.toLowerCase()})
                    </label>
                    <input
                      id="statement-reference"
                      value={reference}
                      maxLength={100}
                      onChange={(event) => setReference(event.target.value)}
                    />
                  </div>
                </div>
                <div className={styles.statusActions}>
                  <button type="button" className={ui.primaryButton} disabled={busy} onClick={() => changeStatus("Paid")}>
                    {t.finance.confirmPaid}
                  </button>
                  <button type="button" className={ui.secondaryButton} disabled={busy} onClick={() => setIsPaying(false)}>
                    {t.finance.cancel}
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.statusActions}>
                {statement.status === "Pending" && (
                  <>
                    <button type="button" className={ui.primaryButton} disabled={busy} onClick={() => setIsPaying(true)}>
                      {t.finance.markPaid}
                    </button>
                    <button type="button" className={ui.dangerButton} disabled={busy} onClick={() => changeStatus("Cancelled")}>
                      {t.finance.cancelStatement}
                    </button>
                  </>
                )}
                {statement.status !== "Pending" && (
                  <button type="button" className={ui.secondaryButton} disabled={busy} onClick={() => changeStatus("Pending")}>
                    {t.finance.reopen}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {message && (
          <div className={message.kind === "error" ? ui.alertError : ui.alertSuccess} role={message.kind === "error" ? "alert" : "status"}>
            {message.text}
          </div>
        )}
      </div>
    </Modal>
  );
}
