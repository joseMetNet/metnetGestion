"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sendForm, sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import {
  INCIDENT_DESCRIPTION_MAX_LENGTH,
  INCIDENT_MAX_IMAGES,
  INCIDENT_TITLE_MAX_LENGTH,
  validateIncident,
  type IncidentFieldErrors,
} from "@/lib/incident-validation";
import { TASK_PRIORITIES, type Incident, type IncidentInput, type TaskPriority } from "@/types";
import { ImagePicker } from "./ImagePicker";
import styles from "./Marketing.module.scss";

export interface ProjectOption {
  projectId: number;
  name: string;
}

interface IncidentFormModalProps {
  incident: Incident | null;
  projects: ProjectOption[];
  onClose: () => void;
}

export function IncidentFormModal({ incident, projects, onClose }: IncidentFormModalProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState<IncidentInput>({
    title: incident?.title ?? "",
    description: incident?.description ?? "",
    priority: incident?.priority ?? "Medium",
    projectId: incident?.projectId ?? null,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<IncidentFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const projectOptions =
    incident?.projectId && !projects.some((project) => project.projectId === incident.projectId)
      ? [...projects, { projectId: incident.projectId, name: incident.projectName ?? `#${incident.projectId}` }]
      : projects;

  function update<K extends keyof IncidentInput>(key: K, value: IncidentInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const result = validateIncident(values, t.validation);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }

    setIsSubmitting(true);
    setFormError("");
    let response;
    if (incident) {
      response = await sendJson(`/api/marketing/incidents/${incident.incidentId}`, "PATCH", result.data);
    } else {
      const body = new FormData();
      body.append("title", result.data.title);
      body.append("description", result.data.description);
      body.append("priority", result.data.priority);
      if (result.data.projectId) body.append("projectId", String(result.data.projectId));
      files.forEach((file) => body.append("images", file, file.name));
      response = await sendForm<{ incidentId: number }>("/api/marketing/incidents", "POST", body);
    }
    setIsSubmitting(false);

    if (!response.ok) {
      setErrors(response.fields ?? {});
      setFormError(response.error ?? t.common.genericError);
      return;
    }
    const created = response.data as { incidentId?: number } | undefined;
    if (!incident && created?.incidentId) router.push(`/marketing/${created.incidentId}`);
    else router.refresh();
    onClose();
  }

  return (
    <Modal
      title={incident ? t.marketing.editTitle : t.marketing.createTitle}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className={ui.secondaryButton} onClick={onClose}>
            {t.marketing.cancel}
          </button>
          <button type="submit" form="incident-form" className={ui.primaryButton} disabled={isSubmitting}>
            {incident
              ? isSubmitting
                ? t.marketing.saving
                : t.marketing.save
              : isSubmitting
                ? t.marketing.creating
                : t.marketing.create}
          </button>
        </>
      }
    >
      <form id="incident-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={ui.alertError} role="alert">
            {formError}
          </div>
        )}
        <div className={ui.field}>
          <label htmlFor="incident-title">{t.marketing.titleLabel}</label>
          <input
            id="incident-title"
            value={values.title}
            maxLength={INCIDENT_TITLE_MAX_LENGTH}
            placeholder={t.marketing.titlePlaceholder}
            aria-invalid={errors.title ? true : undefined}
            onChange={(event) => update("title", event.target.value)}
          />
          {errors.title && <span className={ui.fieldError}>{errors.title}</span>}
        </div>
        <div className={ui.field}>
          <label htmlFor="incident-description">{t.marketing.description}</label>
          <textarea
            id="incident-description"
            className={styles.textarea}
            rows={5}
            value={values.description}
            maxLength={INCIDENT_DESCRIPTION_MAX_LENGTH}
            placeholder={t.marketing.descriptionPlaceholder}
            aria-invalid={errors.description ? true : undefined}
            onChange={(event) => update("description", event.target.value)}
          />
          <span className={styles.counter}>
            {values.description.length}/{INCIDENT_DESCRIPTION_MAX_LENGTH}
          </span>
          {errors.description && <span className={ui.fieldError}>{errors.description}</span>}
        </div>
        <div className={ui.fieldRow}>
          <div className={ui.field}>
            <label htmlFor="incident-priority">{t.marketing.priority}</label>
            <select
              id="incident-priority"
              value={values.priority}
              onChange={(event) => update("priority", event.target.value as TaskPriority)}
            >
              {TASK_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {t.taskPriority[priority]}
                </option>
              ))}
            </select>
          </div>
          <div className={ui.field}>
            <label htmlFor="incident-project">{t.marketing.project}</label>
            <select
              id="incident-project"
              value={values.projectId ?? ""}
              aria-invalid={errors.projectId ? true : undefined}
              onChange={(event) => update("projectId", event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">{t.marketing.projectOptional}</option>
              {projectOptions.map((project) => (
                <option key={project.projectId} value={project.projectId}>
                  {project.name}
                </option>
              ))}
            </select>
            {errors.projectId && <span className={ui.fieldError}>{errors.projectId}</span>}
          </div>
        </div>
        {!incident && (
          <div className={ui.field}>
            <span className={styles.fieldLabel}>{t.marketing.images}</span>
            <ImagePicker
              files={files}
              maxFiles={INCIDENT_MAX_IMAGES}
              disabled={isSubmitting}
              onChange={(next) => {
                setFiles(next);
                setErrors((current) => ({ ...current, images: undefined }));
              }}
              onError={(message) => setErrors((current) => ({ ...current, images: message || undefined }))}
            />
            {errors.images && <span className={ui.fieldError}>{errors.images}</span>}
          </div>
        )}
      </form>
    </Modal>
  );
}
