"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { PROJECT_NAME_MAX_LENGTH, validateProject, type ProjectFieldErrors } from "@/lib/project-validation";
import { PROJECT_STATUSES, type ProjectHealth, type ProjectInput } from "@/types";

interface ProjectFormModalProps {
  project: ProjectHealth | null;
  today: string;
  onClose: () => void;
}

export function ProjectFormModal({ project, today, onClose }: ProjectFormModalProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState<ProjectInput>({
    name: project?.name ?? "",
    clientName: project?.clientName ?? "",
    startDate: project?.startDate ?? today,
    endDate: project?.endDate ?? "",
    status: project?.status ?? "Planned",
  });
  const [errors, setErrors] = useState<ProjectFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function update<K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const result = validateProject(values, t.validation);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }

    setIsSubmitting(true);
    setFormError("");
    const response = project
      ? await sendJson(`/api/projects/${project.projectId}`, "PATCH", result.data)
      : await sendJson<{ projectId: number }>("/api/projects", "POST", result.data);
    setIsSubmitting(false);

    if (!response.ok) {
      setErrors(response.fields ?? {});
      setFormError(response.error ?? t.common.genericError);
      return;
    }
    const created = response.data as { projectId?: number } | undefined;
    if (!project && created?.projectId) router.push(`/projects/${created.projectId}`);
    else router.refresh();
    onClose();
  }

  const text = (key: "name" | "clientName", label: string) => (
    <div className={ui.field}>
      <label htmlFor={`project-${key}`}>{label}</label>
      <input
        id={`project-${key}`}
        value={values[key]}
        maxLength={PROJECT_NAME_MAX_LENGTH}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
      />
      {errors[key] && <span className={ui.fieldError}>{errors[key]}</span>}
    </div>
  );

  const date = (key: "startDate" | "endDate", label: string) => (
    <div className={ui.field}>
      <label htmlFor={`project-${key}`}>{label}</label>
      <input
        id={`project-${key}`}
        type="date"
        value={values[key]}
        min={key === "endDate" ? values.startDate || undefined : undefined}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(event) => update(key, event.target.value)}
      />
      {errors[key] && <span className={ui.fieldError}>{errors[key]}</span>}
    </div>
  );

  return (
    <Modal
      title={project ? t.projects.editTitle : t.projects.createTitle}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={ui.secondaryButton} onClick={onClose}>
            {t.projects.cancel}
          </button>
          <button type="submit" form="project-form" className={ui.primaryButton} disabled={isSubmitting}>
            {project
              ? isSubmitting
                ? t.projects.saving
                : t.projects.save
              : isSubmitting
                ? t.projects.creating
                : t.projects.create}
          </button>
        </>
      }
    >
      <form id="project-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={ui.alertError} role="alert">
            {formError}
          </div>
        )}
        {text("name", t.projects.name)}
        {text("clientName", t.projects.client)}
        <div className={ui.fieldRow}>
          {date("startDate", t.projects.startDate)}
          {date("endDate", t.projects.endDate)}
        </div>
        <div className={ui.field}>
          <label htmlFor="project-status">{t.projects.status}</label>
          <select
            id="project-status"
            value={values.status}
            onChange={(event) => update("status", event.target.value as ProjectInput["status"])}
          >
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t.projectStatus[status]}
              </option>
            ))}
          </select>
        </div>
      </form>
    </Modal>
  );
}
