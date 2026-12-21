"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import {
  BANK_ACCOUNT_TYPES,
  DOCUMENT_TYPES,
  EMPLOYMENT_TYPES,
  validateEmployeeProfile,
  type Employee,
  type EmployeeFieldErrors,
  type EmployeeProfileInput,
} from "@/lib/hr";
import styles from "./Hr.module.scss";

interface EmployeeModalProps {
  employee: Employee;
  canEdit: boolean;
  timeZone: string;
  onClose: () => void;
}

type Values = Record<keyof EmployeeProfileInput, string>;

const EMPTY: Values = {
  documentType: "CC",
  documentNumber: "",
  jobTitle: "",
  employmentType: "Contractor",
  hireDate: "",
  phone: "",
  city: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  bankName: "",
  bankAccountType: "",
  bankAccountNumber: "",
  notes: "",
};

function toValues(profile: Employee["profile"]): Values {
  if (!profile) return EMPTY;
  return Object.fromEntries(Object.keys(EMPTY).map((key) => [key, profile[key as keyof EmployeeProfileInput] ?? ""])) as Values;
}

export function EmployeeModal({ employee, canEdit, timeZone, onClose }: EmployeeModalProps) {
  const { t } = useI18n();
  const router = useRouter();
  const profile = employee.profile;
  const [isEditing, setIsEditing] = useState(false);
  const [values, setValues] = useState<Values>(() => toValues(profile));
  const [errors, setErrors] = useState<EmployeeFieldErrors>({});
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const show = (value: string | null | undefined) => value || t.hr.notSet;

  function update(key: keyof Values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) return;
    const result = validateEmployeeProfile(values, t.validation);
    if (!result.success) return setErrors(result.errors);
    setIsSaving(true);
    setMessage(null);
    const response = await sendJson(`/api/hr/employees/${employee.developerId}`, "PUT", result.data);
    setIsSaving(false);
    if (!response.ok) {
      setErrors(response.fields ?? {});
      return setMessage({ kind: "error", text: response.error ?? t.common.genericError });
    }
    setIsEditing(false);
    setMessage({ kind: "success", text: t.hr.saved });
    router.refresh();
  }

  const input = (key: keyof Values, label: string, type = "text", maxLength?: number) => (
    <div className={ui.field}>
      <label htmlFor={`hr-${key}`}>{label}</label>
      <input
        id={`hr-${key}`}
        type={type}
        value={values[key]}
        maxLength={maxLength}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
      />
      {errors[key] && <span className={ui.fieldError}>{errors[key]}</span>}
    </div>
  );

  const select = (key: keyof Values, label: string, options: { value: string; label: string }[]) => (
    <div className={ui.field}>
      <label htmlFor={`hr-${key}`}>{label}</label>
      <select
        id={`hr-${key}`}
        value={values[key]}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {errors[key] && <span className={ui.fieldError}>{errors[key]}</span>}
    </div>
  );

  const item = (label: string, value: string | null | undefined) => (
    <div>
      <dt>{label}</dt>
      <dd>{show(value)}</dd>
    </div>
  );

  const view = profile && (
    <div className={styles.sections}>
      <section>
        <h3>{t.hr.sections.identity}</h3>
        <dl className={styles.details}>
          {item(t.hr.documentType, t.documentTypes[profile.documentType])}
          {item(t.hr.documentNumber, profile.documentNumber)}
          {item(t.hr.jobTitle, profile.jobTitle)}
          {item(t.hr.employmentType, t.employmentTypes[profile.employmentType])}
          {item(t.hr.hireDate, profile.hireDate ? formatDate(profile.hireDate, t.dateLocale) : null)}
        </dl>
      </section>
      <section>
        <h3>{t.hr.sections.contact}</h3>
        <dl className={styles.details}>
          {item(t.finance.columns.email, employee.email)}
          {item(t.hr.phone, profile.phone)}
          {item(t.hr.city, profile.city)}
          {item(t.hr.emergencyContactName, profile.emergencyContactName)}
          {item(t.hr.emergencyContactPhone, profile.emergencyContactPhone)}
        </dl>
      </section>
      <section>
        <h3>{t.hr.sections.bank}</h3>
        <dl className={styles.details}>
          {item(t.hr.bankName, profile.bankName)}
          {item(t.hr.bankAccountType, profile.bankAccountType ? t.bankAccountTypes[profile.bankAccountType] : null)}
          {item(t.hr.bankAccountNumber, profile.bankAccountNumber)}
        </dl>
      </section>
      {profile.notes && (
        <section>
          <h3>{t.hr.sections.notes}</h3>
          <p className={styles.notes}>{profile.notes}</p>
        </section>
      )}
      {profile.updatedAt && <p className={ui.hint}>{t.hr.lastUpdate(formatDate(profile.updatedAt, t.dateLocale, timeZone))}</p>}
    </div>
  );

  const form = (
    <form id="employee-form" className={styles.sections} onSubmit={handleSubmit} noValidate>
      <section>
        <h3>{t.hr.sections.identity}</h3>
        <div className={ui.form}>
          <div className={ui.fieldRow}>
            {select(
              "documentType",
              t.hr.documentType,
              DOCUMENT_TYPES.map((type) => ({ value: type, label: t.documentTypes[type] })),
            )}
            {input("documentNumber", t.hr.documentNumber, "text", 30)}
          </div>
          <div className={ui.fieldRow}>
            {input("jobTitle", t.hr.jobTitle, "text", 100)}
            {select(
              "employmentType",
              t.hr.employmentType,
              EMPLOYMENT_TYPES.map((type) => ({ value: type, label: t.employmentTypes[type] })),
            )}
            {input("hireDate", t.hr.hireDate, "date")}
          </div>
        </div>
      </section>
      <section>
        <h3>{t.hr.sections.contact}</h3>
        <div className={ui.form}>
          <div className={ui.fieldRow}>
            {input("phone", t.hr.phone, "tel", 30)}
            {input("city", t.hr.city, "text", 80)}
          </div>
          <div className={ui.fieldRow}>
            {input("emergencyContactName", t.hr.emergencyContactName, "text", 100)}
            {input("emergencyContactPhone", t.hr.emergencyContactPhone, "tel", 30)}
          </div>
        </div>
      </section>
      <section>
        <h3>{t.hr.sections.bank}</h3>
        <div className={ui.form}>
          <div className={ui.fieldRow}>
            {input("bankName", t.hr.bankName, "text", 80)}
            {select("bankAccountType", t.hr.bankAccountType, [
              { value: "", label: t.hr.select },
              ...BANK_ACCOUNT_TYPES.map((type) => ({ value: type, label: t.bankAccountTypes[type] })),
            ])}
            {input("bankAccountNumber", t.hr.bankAccountNumber, "text", 30)}
          </div>
        </div>
      </section>
      <section>
        <h3>{t.hr.sections.notes}</h3>
        <div className={ui.field}>
          <textarea
            id="hr-notes"
            aria-label={t.hr.notes}
            className={styles.textarea}
            rows={3}
            maxLength={1000}
            value={values.notes}
            onChange={(event) => update("notes", event.target.value)}
          />
        </div>
      </section>
    </form>
  );

  return (
    <Modal
      title={t.hr.recordTitle(employee.fullName)}
      onClose={onClose}
      wide
      footer={
        isEditing ? (
          <>
            <button
              type="button"
              className={ui.secondaryButton}
              onClick={() => {
                setIsEditing(false);
                setValues(toValues(profile));
                setErrors({});
              }}
            >
              {t.hr.cancel}
            </button>
            <button type="submit" form="employee-form" className={ui.primaryButton} disabled={isSaving}>
              {isSaving ? t.hr.saving : t.hr.save}
            </button>
          </>
        ) : (
          <>
            {canEdit && (
              <button type="button" className={ui.secondaryButton} onClick={() => setIsEditing(true)}>
                {profile ? t.hr.editRecord : t.hr.createRecord}
              </button>
            )}
            <button type="button" className={ui.primaryButton} onClick={onClose}>
              {t.hr.close}
            </button>
          </>
        )
      }
    >
      <div className={ui.form}>
        {message && (
          <div className={message.kind === "error" ? ui.alertError : ui.alertSuccess} role={message.kind === "error" ? "alert" : "status"}>
            {message.text}
          </div>
        )}
        {isEditing ? form : (view ?? <p className={styles.empty}>{t.hr.noRecordYet}</p>)}
      </div>
    </Modal>
  );
}
