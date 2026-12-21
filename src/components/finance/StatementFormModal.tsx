"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { addDays } from "@/lib/dates";
import {
  DOCUMENT_CONTENT_TYPES,
  formatMoney,
  validateStatement,
  type BillingStatement,
  type Contract,
  type StatementInput,
} from "@/lib/finance";
import { checkDocument, uploadDocumentFile } from "./DocumentField";
import styles from "./Finance.module.scss";

interface StatementFormModalProps {
  statement: BillingStatement | null;
  contracts: Contract[];
  defaultContractId?: number;
  today: string;
  onClose: () => void;
}

type Values = Record<keyof StatementInput, string>;
type Errors = Partial<Record<keyof StatementInput | "document", string>>;

const DEFAULT_DUE_DAYS = 30;

function remainingFor(contract: Contract, statement: BillingStatement | null): number {
  const previous = statement && statement.contractId === contract.contractId ? statement.amount : 0;
  return Math.max(contract.amount - contract.billedAmount + previous, 0);
}

export function StatementFormModal({ statement, contracts, defaultContractId, today, onClose }: StatementFormModalProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState<Values>({
    contractId: String(statement?.contractId ?? defaultContractId ?? ""),
    issueDate: statement?.issueDate ?? today,
    dueDate: statement?.dueDate ?? addDays(today, DEFAULT_DUE_DAYS),
    periodStart: statement?.periodStart ?? "",
    periodEnd: statement?.periodEnd ?? "",
    concept: statement?.concept ?? "",
    amount: statement ? String(statement.amount) : "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const contract = contracts.find((item) => String(item.contractId) === values.contractId) ?? null;

  function update(key: keyof Values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function selectContract(value: string) {
    update("contractId", value);
    const selected = contracts.find((item) => String(item.contractId) === value);
    if (selected && !values.amount) {
      const suggested = selected.paymentTerms === "Monthly" ? selected.amount : remainingFor(selected, statement);
      if (suggested > 0) update("amount", String(suggested));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const result = validateStatement(values, t.validation);
    if (!result.success) return setErrors(result.errors);

    setIsSubmitting(true);
    setFormError("");
    const { contractId, ...details } = result.data;
    const response = statement
      ? await sendJson(`/api/finance/statements/${statement.statementId}`, "PATCH", details)
      : await sendJson<{ statementId: number }>("/api/finance/statements", "POST", { contractId, ...details });

    if (!response.ok) {
      setIsSubmitting(false);
      setErrors(response.fields ?? {});
      return setFormError(response.error ?? t.common.genericError);
    }

    const created = response.data as { statementId?: number } | undefined;
    if (file && created?.statementId) {
      const upload = await uploadDocumentFile(`/api/finance/statements/${created.statementId}/document`, file);
      if (!upload.ok) {
        setIsSubmitting(false);
        router.refresh();
        return setFormError(`${t.finance.savedButDocumentFailed} ${upload.error ?? t.common.genericError}`);
      }
    }
    setIsSubmitting(false);
    router.refresh();
    onClose();
  }

  const input = (key: keyof Values, label: string, type = "text", extra: Record<string, string | number> = {}) => (
    <div className={ui.field}>
      <label htmlFor={`statement-${key}`}>{label}</label>
      <input
        id={`statement-${key}`}
        type={type}
        value={values[key]}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
        {...extra}
      />
      {errors[key] && <span className={ui.fieldError}>{errors[key]}</span>}
    </div>
  );

  const groups = (["Company", "Developer"] as const)
    .map((partyType) => ({ partyType, items: contracts.filter((item) => item.partyType === partyType) }))
    .filter((group) => group.items.length > 0);

  return (
    <Modal
      title={statement ? t.finance.editStatement : t.finance.newStatement}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className={ui.secondaryButton} onClick={onClose}>
            {t.finance.cancel}
          </button>
          <button type="submit" form="statement-form" className={ui.primaryButton} disabled={isSubmitting}>
            {statement ? (isSubmitting ? t.finance.saving : t.finance.save) : isSubmitting ? t.finance.creating : t.finance.create}
          </button>
        </>
      }
    >
      <form id="statement-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={ui.alertError} role="alert">
            {formError}
          </div>
        )}
        <div className={ui.field}>
          <label htmlFor="statement-contractId">{t.finance.contract}</label>
          <select
            id="statement-contractId"
            value={values.contractId}
            disabled={Boolean(statement)}
            aria-invalid={errors.contractId ? true : undefined}
            onChange={(event) => selectContract(event.target.value)}
          >
            <option value="">{contracts.length ? t.finance.selectContract : t.finance.noBillableContracts}</option>
            {groups.map((group) => (
              <optgroup key={group.partyType} label={t.direction[group.partyType]}>
                {group.items.map((item) => (
                  <option key={item.contractId} value={item.contractId}>
                    {item.contractNumber} · {item.partyName} · {item.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {errors.contractId ? (
            <span className={ui.fieldError}>{errors.contractId}</span>
          ) : (
            contract && (
              <span className={styles.fieldHint}>
                {contract.paymentTerms === "Monthly"
                  ? t.finance.monthlyAmount(formatMoney(contract.amount, contract.currency, t.dateLocale))
                  : t.finance.remainingToBill(formatMoney(remainingFor(contract, statement), contract.currency, t.dateLocale))}
              </span>
            )
          )}
        </div>
        <div className={ui.field}>
          <label htmlFor="statement-concept">{t.finance.concept}</label>
          <textarea
            id="statement-concept"
            className={styles.textarea}
            rows={3}
            maxLength={500}
            value={values.concept}
            aria-invalid={errors.concept ? true : undefined}
            onChange={(event) => update("concept", event.target.value)}
          />
          {errors.concept && <span className={ui.fieldError}>{errors.concept}</span>}
        </div>
        <div className={ui.fieldRow}>
          {input("amount", contract ? `${t.finance.amount} (${contract.currency})` : t.finance.amount, "number", { min: 0, step: "0.01" })}
          {input("issueDate", t.finance.issueDate, "date")}
          {input("dueDate", t.finance.dueDate, "date", { min: values.issueDate })}
        </div>
        <div className={ui.fieldRow}>
          {input("periodStart", `${t.finance.periodStart} (${t.finance.optional.toLowerCase()})`, "date")}
          {input("periodEnd", `${t.finance.periodEnd} (${t.finance.optional.toLowerCase()})`, "date", { min: values.periodStart })}
        </div>
        {!statement && (
          <div className={ui.field}>
            <label htmlFor="statement-document">
              {t.finance.document} ({t.finance.optional.toLowerCase()})
            </label>
            <input
              id="statement-document"
              type="file"
              accept={DOCUMENT_CONTENT_TYPES.join(",")}
              onChange={async (event) => {
                const selected = event.target.files?.[0] ?? null;
                const problem = selected ? await checkDocument(selected, t.validation) : null;
                setErrors((current) => ({ ...current, document: problem ?? undefined }));
                setFile(problem ? null : selected);
                if (problem) event.target.value = "";
              }}
            />
            {errors.document && <span className={ui.fieldError}>{errors.document}</span>}
          </div>
        )}
      </form>
    </Modal>
  );
}
