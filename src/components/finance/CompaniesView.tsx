"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { DeleteButton } from "@/components/delete-button/DeleteButton";
import { PlusIcon, SearchIcon } from "@/components/icons";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { validateCompany, type Company, type CompanyInput } from "@/lib/finance";
import styles from "./Finance.module.scss";

interface CompaniesViewProps {
  companies: Company[];
  canEdit: boolean;
}

type TextKey = Exclude<keyof CompanyInput, "isActive">;

function CompanyFormModal({ company, onClose }: { company: Company | null; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState<Record<TextKey, string> & { isActive: boolean }>({
    name: company?.name ?? "",
    taxId: company?.taxId ?? "",
    contactName: company?.contactName ?? "",
    contactEmail: company?.contactEmail ?? "",
    phone: company?.phone ?? "",
    isActive: company?.isActive ?? true,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof CompanyInput, string>>>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const result = validateCompany(values, t.validation);
    if (!result.success) return setErrors(result.errors);
    setIsSubmitting(true);
    setFormError("");
    const response = company
      ? await sendJson(`/api/finance/companies/${company.companyId}`, "PATCH", result.data)
      : await sendJson("/api/finance/companies", "POST", result.data);
    setIsSubmitting(false);
    if (!response.ok) {
      setErrors(response.fields ?? {});
      return setFormError(response.error ?? t.common.genericError);
    }
    router.refresh();
    onClose();
  }

  const field = (key: TextKey, label: string, maxLength: number, type = "text") => (
    <div className={ui.field}>
      <label htmlFor={`company-${key}`}>{label}</label>
      <input
        id={`company-${key}`}
        type={type}
        value={values[key]}
        maxLength={maxLength}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => {
          setValues((current) => ({ ...current, [key]: event.target.value }));
          setErrors((current) => ({ ...current, [key]: undefined }));
        }}
      />
      {errors[key] && <span className={ui.fieldError}>{errors[key]}</span>}
    </div>
  );

  return (
    <Modal
      title={company ? t.finance.editCompany : t.finance.newCompany}
      onClose={onClose}
      footer={
        <>
          {company && (
            <DeleteButton
              url={`/api/finance/companies/${company.companyId}`}
              title={t.deletion.companyTitle}
              message={t.deletion.companyText(company.name)}
              className={`${ui.dangerButton} ${styles.footerStart}`}
              disabled={isSubmitting}
              onDeleted={() => {
                router.refresh();
                onClose();
              }}
            />
          )}
          <button type="button" className={ui.secondaryButton} onClick={onClose}>
            {t.finance.cancel}
          </button>
          <button type="submit" form="company-form" className={ui.primaryButton} disabled={isSubmitting}>
            {company ? (isSubmitting ? t.finance.saving : t.finance.save) : isSubmitting ? t.finance.creating : t.finance.create}
          </button>
        </>
      }
    >
      <form id="company-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={ui.alertError} role="alert">
            {formError}
          </div>
        )}
        {field("name", t.finance.companyName, 150)}
        {field("taxId", `${t.finance.taxId} (${t.finance.optional.toLowerCase()})`, 30)}
        <div className={ui.fieldRow}>
          {field("contactName", `${t.finance.contactName} (${t.finance.optional.toLowerCase()})`, 100)}
          {field("phone", `${t.finance.phone} (${t.finance.optional.toLowerCase()})`, 30, "tel")}
        </div>
        {field("contactEmail", `${t.finance.contactEmail} (${t.finance.optional.toLowerCase()})`, 100, "email")}
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={values.isActive}
            onChange={(event) => setValues((current) => ({ ...current, isActive: event.target.checked }))}
          />
          {t.finance.activeCompany}
        </label>
      </form>
    </Modal>
  );
}

type Dialog = { companyId: number | null } | null;

export function CompaniesView({ companies, canEdit }: CompaniesViewProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = useCallback(() => setDialog(null), []);
  const editing = dialog?.companyId ? (companies.find((item) => item.companyId === dialog.companyId) ?? null) : null;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return companies.filter((item) =>
      [item.name, item.taxId, item.contactName, item.contactEmail].join(" ").toLowerCase().includes(query),
    );
  }, [companies, search]);

  const dash = (value: string | null) => value ?? "—";
  const columns: TableColumn<Company>[] = [
    { key: "name", label: t.finance.columns.name, sortable: true, render: (row) => <span className={styles.partyName}>{row.name}</span> },
    { key: "taxId", label: t.finance.columns.taxId, render: (row) => dash(row.taxId) },
    { key: "contactName", label: t.finance.columns.contact, sortable: true, render: (row) => dash(row.contactName) },
    { key: "contactEmail", label: t.finance.columns.email, render: (row) => dash(row.contactEmail) },
    { key: "phone", label: t.finance.columns.phone, render: (row) => dash(row.phone) },
    { key: "contractCount", label: t.finance.columns.contracts, sortable: true },
    {
      key: "isActive",
      label: t.finance.columns.status,
      render: (row) => (
        <span className={`${styles.badge} ${row.isActive ? styles.toneSuccess : styles.toneNeutral}`}>
          {row.isActive ? t.finance.active : t.finance.inactive}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className={styles.toolbar}>
        <div className={ui.searchBox}>
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder={t.finance.searchCompanies}
            aria-label={t.finance.searchCompanies}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {canEdit && (
          <button type="button" className={ui.primaryButton} onClick={() => setDialog({ companyId: null })}>
            <PlusIcon size={16} />
            {t.finance.newCompany}
          </button>
        )}
      </div>
      <DataTable
        columns={columns}
        data={filtered}
        getRowKey={(row) => row.companyId}
        pageSize={10}
        emptyMessage={t.finance.emptyCompanies}
        onRowClick={canEdit ? (row) => setDialog({ companyId: row.companyId }) : undefined}
      />
      {dialog && <CompanyFormModal key={dialog.companyId ?? "new"} company={editing} onClose={close} />}
    </>
  );
}
