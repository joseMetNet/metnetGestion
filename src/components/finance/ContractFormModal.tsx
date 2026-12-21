"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import {
  CONTRACT_STATUSES,
  CURRENCIES,
  DOCUMENT_CONTENT_TYPES,
  PARTY_TYPES,
  PAYMENT_TERMS,
  validateContract,
  type Contract,
  type ContractInput,
  type PartyOption,
} from "@/lib/finance";
import { checkDocument, uploadDocumentFile } from "./DocumentField";
import styles from "./Finance.module.scss";

export interface ContractFormOptions {
  developers: PartyOption[];
  companies: PartyOption[];
  projects: { projectId: number; name: string }[];
}

interface ContractFormModalProps {
  contract: Contract | null;
  options: ContractFormOptions;
  today: string;
  onClose: () => void;
}

type Values = Record<keyof ContractInput, string>;
type Errors = Partial<Record<keyof ContractInput | "document", string>>;

export function ContractFormModal({ contract, options, today, onClose }: ContractFormModalProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState<Values>({
    partyType: contract?.partyType ?? "Developer",
    developerId: String(contract?.developerId ?? ""),
    companyId: String(contract?.companyId ?? ""),
    projectId: String(contract?.projectId ?? ""),
    title: contract?.title ?? "",
    description: contract?.description ?? "",
    startDate: contract?.startDate ?? today,
    endDate: contract?.endDate ?? "",
    amount: contract ? String(contract.amount) : "",
    currency: contract?.currency ?? "COP",
    paymentTerms: contract?.paymentTerms ?? "Monthly",
    status: contract?.status ?? "Active",
  });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isLocked = Boolean(contract && contract.statementCount > 0);
  const isDeveloper = values.partyType === "Developer";
  const parties = (isDeveloper ? options.developers : options.companies).filter(
    (party) => party.isActive || party.id === (isDeveloper ? contract?.developerId : contract?.companyId),
  );

  function update(key: keyof Values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const result = validateContract(values, t.validation);
    if (!result.success) return setErrors(result.errors);

    setIsSubmitting(true);
    setFormError("");
    const response = contract
      ? await sendJson(`/api/finance/contracts/${contract.contractId}`, "PATCH", result.data)
      : await sendJson<{ contractId: number }>("/api/finance/contracts", "POST", result.data);
    if (!response.ok) {
      setIsSubmitting(false);
      setErrors(response.fields ?? {});
      return setFormError(response.error ?? t.common.genericError);
    }

    const created = response.data as { contractId?: number } | undefined;
    if (file && created?.contractId) {
      const upload = await uploadDocumentFile(`/api/finance/contracts/${created.contractId}/document`, file);
      if (!upload.ok) {
        setIsSubmitting(false);
        router.push(`/finance/contracts/${created.contractId}`);
        return setFormError(`${t.finance.savedButDocumentFailed} ${upload.error ?? t.common.genericError}`);
      }
    }
    setIsSubmitting(false);
    if (created?.contractId) router.push(`/finance/contracts/${created.contractId}`);
    router.refresh();
    onClose();
  }

  const error = (key: keyof Errors) => errors[key] && <span className={ui.fieldError}>{errors[key]}</span>;

  const select = (key: keyof Values, label: string, items: { value: string; label: string }[], disabled = false) => (
    <div className={ui.field}>
      <label htmlFor={`contract-${key}`}>{label}</label>
      <select
        id={`contract-${key}`}
        value={values[key]}
        disabled={disabled}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
      >
        {items.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      {error(key)}
    </div>
  );

  const input = (key: keyof Values, label: string, type = "text", extra: Record<string, string | number> = {}) => (
    <div className={ui.field}>
      <label htmlFor={`contract-${key}`}>{label}</label>
      <input
        id={`contract-${key}`}
        type={type}
        value={values[key]}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
        {...extra}
      />
      {error(key)}
    </div>
  );

  const partyKey = isDeveloper ? "developerId" : "companyId";

  return (
    <Modal
      title={contract ? t.finance.editContract : t.finance.newContract}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className={ui.secondaryButton} onClick={onClose}>
            {t.finance.cancel}
          </button>
          <button type="submit" form="contract-form" className={ui.primaryButton} disabled={isSubmitting}>
            {contract ? (isSubmitting ? t.finance.saving : t.finance.save) : isSubmitting ? t.finance.creating : t.finance.create}
          </button>
        </>
      }
    >
      <form id="contract-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={ui.alertError} role="alert">
            {formError}
          </div>
        )}
        <div className={ui.field}>
          <span className={styles.panelTitle}>{t.finance.partyType}</span>
          <div className={styles.segmented} role="group" aria-label={t.finance.partyType}>
            {PARTY_TYPES.map((partyType) => (
              <button
                key={partyType}
                type="button"
                className={values.partyType === partyType ? styles.segmentActive : ""}
                aria-pressed={values.partyType === partyType}
                disabled={isLocked}
                onClick={() => update("partyType", partyType)}
              >
                {t.partyType[partyType]} · {t.direction[partyType]}
              </button>
            ))}
          </div>
        </div>
        <div className={ui.fieldRow}>
          {select(
            partyKey,
            isDeveloper ? t.finance.developer : t.finance.company,
            [
              { value: "", label: isDeveloper ? t.finance.selectDeveloper : t.finance.selectCompany },
              ...parties.map((party) => ({ value: String(party.id), label: party.name })),
            ],
            isLocked,
          )}
          {select("projectId", `${t.finance.project} (${t.finance.optional.toLowerCase()})`, [
            { value: "", label: t.finance.noProject },
            ...options.projects.map((project) => ({ value: String(project.projectId), label: project.name })),
          ])}
        </div>
        {input("title", t.finance.contractTitle, "text", { maxLength: 150 })}
        <div className={ui.field}>
          <label htmlFor="contract-description">
            {t.finance.description} ({t.finance.optional.toLowerCase()})
          </label>
          <textarea
            id="contract-description"
            className={styles.textarea}
            rows={3}
            maxLength={1000}
            value={values.description}
            aria-invalid={errors.description ? true : undefined}
            onChange={(event) => update("description", event.target.value)}
          />
          {error("description")}
        </div>
        <div className={ui.fieldRow}>
          {input("amount", t.finance.amount, "number", { min: 0, step: "0.01" })}
          {select(
            "currency",
            t.finance.currency,
            CURRENCIES.map((currency) => ({ value: currency, label: currency })),
            isLocked,
          )}
          {select(
            "paymentTerms",
            t.finance.paymentTerms,
            PAYMENT_TERMS.map((terms) => ({ value: terms, label: t.paymentTerms[terms] })),
          )}
        </div>
        <div className={ui.fieldRow}>
          {input("startDate", t.finance.startDate, "date")}
          {input("endDate", `${t.finance.endDate} (${t.finance.optional.toLowerCase()})`, "date", { min: values.startDate })}
          {select(
            "status",
            t.finance.status,
            CONTRACT_STATUSES.map((status) => ({ value: status, label: t.contractStatus[status] })),
          )}
        </div>
        {!contract && (
          <div className={ui.field}>
            <label htmlFor="contract-document">
              {t.finance.document} ({t.finance.optional.toLowerCase()})
            </label>
            <input
              id="contract-document"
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
            {error("document")}
          </div>
        )}
      </form>
    </Modal>
  );
}
