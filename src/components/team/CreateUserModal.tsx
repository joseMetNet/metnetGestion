"use client";

import { useState, type FormEvent } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { getRoleName, type Role } from "@/lib/roles";
import { TEAM_EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, validateNewUser, type NewUserFieldErrors } from "@/lib/team-validation";
import type { TeamMember } from "@/types";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";

interface CreateUserModalProps {
  developer: TeamMember | null;
  assignableRoles: Role[];
  onClose: () => void;
  onCreated: (name: string, password: string) => void;
}

export function CreateUserModal({ developer, assignableRoles, onClose, onCreated }: CreateUserModalProps) {
  const { t, locale } = useI18n();
  const developerRole = developer
    ? (assignableRoles.find((role) => role.roleCode === "Developer") ?? assignableRoles.find((role) => role.tier === "Member"))
    : undefined;
  const [values, setValues] = useState({
    firstName: developer?.firstName ?? "",
    lastName: developer?.lastName ?? "",
    email: developer?.email ?? "",
    roleCode: developerRole?.roleCode ?? "",
  });
  const [errors, setErrors] = useState<NewUserFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function update(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const input = { ...values, developerId: developer?.developerId ?? null };
    const result = validateNewUser(input, t.validation);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }

    setIsSubmitting(true);
    setFormError("");
    const response = await sendJson<{ temporaryPassword: string }>("/api/team/users", "POST", result.data);
    setIsSubmitting(false);
    if (response.ok && response.data) {
      onCreated(`${result.data.firstName} ${result.data.lastName}`, response.data.temporaryPassword);
      return;
    }
    setErrors(response.fields ?? {});
    setFormError(response.error ?? t.common.genericError);
  }

  const field = (key: "firstName" | "lastName" | "email", label: string, maxLength: number, type = "text") => (
    <div className={ui.field}>
      <label htmlFor={`new-${key}`}>{label}</label>
      <input
        id={`new-${key}`}
        type={type}
        value={values[key]}
        maxLength={maxLength}
        readOnly={Boolean(developer)}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
      />
      {errors[key] && <span className={ui.fieldError}>{errors[key]}</span>}
    </div>
  );

  const title = developer ? t.team.giveAccessTitle(`${developer.firstName} ${developer.lastName}`) : t.team.createTitle;

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={ui.secondaryButton} onClick={onClose}>
            {t.team.cancel}
          </button>
          <button type="submit" form="create-user-form" className={ui.primaryButton} disabled={isSubmitting}>
            {isSubmitting ? t.team.creating : t.team.create}
          </button>
        </>
      }
    >
      <form id="create-user-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={ui.alertError} role="alert">
            {formError}
          </div>
        )}
        <p className={ui.hint}>{t.team.createHint}</p>
        <div className={ui.fieldRow}>
          {field("firstName", t.team.firstName, NAME_MAX_LENGTH)}
          {field("lastName", t.team.lastName, NAME_MAX_LENGTH)}
        </div>
        {field("email", t.team.email, TEAM_EMAIL_MAX_LENGTH, "email")}
        <div className={ui.field}>
          <label htmlFor="new-roleCode">{t.team.role}</label>
          <select
            id="new-roleCode"
            value={values.roleCode}
            aria-invalid={errors.roleCode ? true : undefined}
            onChange={(event) => update("roleCode", event.target.value)}
          >
            <option value="">{t.team.selectRole}</option>
            {assignableRoles.map((role) => (
              <option key={role.roleCode} value={role.roleCode}>
                {getRoleName(role, locale)}
              </option>
            ))}
          </select>
          {errors.roleCode && <span className={ui.fieldError}>{errors.roleCode}</span>}
        </div>
      </form>
    </Modal>
  );
}
