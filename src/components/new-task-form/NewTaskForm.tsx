"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { BriefcaseIcon, CalendarIcon, ChevronDownIcon, ChevronLeftIcon, PlusIcon, UserIcon } from "@/components/icons";
import { AttachmentPicker } from "@/components/task-attachments/AttachmentPicker";
import { sendForm } from "@/components/ui/api";
import { useI18n } from "@/i18n/I18nProvider";
import { addDays } from "@/lib/dates";
import { ATTACHMENTS_PER_TASK } from "@/lib/task-attachments";
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  validateCreateTask,
  type TaskFieldErrors,
} from "@/lib/task-validation";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Developer,
  type ProjectHealth,
  type Task,
  type TaskPriority,
} from "@/types";
import styles from "./NewTaskForm.module.scss";

const REDIRECT_DELAY_MS = 1800;
const PARTIAL_REDIRECT_DELAY_MS = 6000;

const priorityDots: Record<TaskPriority, string> = {
  Low: styles.dotLow,
  Medium: styles.dotMedium,
  High: styles.dotHigh,
};

interface FieldProps {
  id: string;
  label: string;
  icon?: ReactNode;
  required?: boolean;
  error?: string;
  children: ReactNode;
}

function Field({ id, label, icon, required, error, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <label className={styles.fieldLabel} htmlFor={id}>
        {icon}
        {label}
        {required && <span className={styles.required}>*</span>}
      </label>
      {children}
      {error && (
        <span id={`${id}-error`} className={styles.fieldError}>
          {error}
        </span>
      )}
    </div>
  );
}

interface NewTaskFormProps {
  projects: ProjectHealth[];
  developers: Developer[];
  memberIds: Record<number, number[]>;
  initialProjectId?: number;
  today: string;
}

export function NewTaskForm({ projects, developers, memberIds, initialProjectId, today }: NewTaskFormProps) {
  const router = useRouter();
  const { t } = useI18n();
  const labels = t.newTask;
  const backHref = initialProjectId ? `/projects/${initialProjectId}` : "/dashboard";

  const [values, setValues] = useState({
    title: "",
    description: "",
    projectId: initialProjectId ? String(initialProjectId) : "",
    assigneeId: "",
    priority: "Medium" as TaskPriority,
    status: "ToDo",
    estimatedComplexity: 3,
    dueDate: "",
  });
  const [errors, setErrors] = useState<TaskFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [filesError, setFilesError] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "created" | "partial">("idle");

  useEffect(() => {
    if (state !== "created" && state !== "partial") return;
    const delay = state === "partial" ? PARTIAL_REDIRECT_DELAY_MS : REDIRECT_DELAY_MS;
    const timeout = setTimeout(() => router.push(backHref), delay);
    return () => clearTimeout(timeout);
  }, [state, router, backHref]);

  const projectMembers = values.projectId ? (memberIds[Number(values.projectId)] ?? []) : [];
  const assignees = developers.filter((developer) => projectMembers.includes(developer.developerId));
  const assigneePlaceholder = !values.projectId
    ? labels.selectProjectFirst
    : assignees.length === 0
      ? labels.noMembers
      : labels.selectAssignee;

  function update(key: keyof typeof values, value: string | number) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      const members = memberIds[Number(next.projectId)] ?? [];
      if (key === "projectId" && !members.includes(Number(current.assigneeId))) next.assigneeId = "";
      return next;
    });
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  /** Props shared by every input, textarea and select. */
  function control(key: Exclude<keyof typeof values, "estimatedComplexity">) {
    return {
      id: key,
      value: values[key],
      "aria-invalid": errors[key] ? true : undefined,
      "aria-describedby": errors[key] ? `${key}-error` : undefined,
      onChange: (event: { target: { value: string } }) => update(key, event.target.value),
    };
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (state !== "idle") return;
    setFormError("");

    const result = validateCreateTask(
      { ...values, projectId: Number(values.projectId), assigneeId: Number(values.assigneeId) },
      today,
      t.validation,
    );
    if (!result.success) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setState("submitting");
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
      });
      if (response.ok) {
        const task: Task = await response.json();
        if (files.length > 0) {
          const form = new FormData();
          files.forEach((file) => form.append("files", file));
          const upload = await sendForm(`/api/tasks/${task.taskId}/attachments`, "POST", form);
          if (!upload.ok) {
            setFormError(t.attachments.createdWithoutFiles(upload.error ?? t.common.genericError));
            setState("partial");
            return;
          }
        }
        setState("created");
        return;
      }
      const body: { error?: string; fields?: TaskFieldErrors } = await response.json();
      setErrors(body.fields ?? {});
      setFormError(body.error ?? t.common.genericError);
    } catch {
      setFormError(t.common.genericError);
    }
    setState("idle");
  }

  return (
    <section className={styles.newTaskPage}>
      <Link href={backHref} className={styles.backLink}>
        <ChevronLeftIcon size={16} />
        {labels.back}
      </Link>

      <h1 className={styles.pageTitle}>{labels.title}</h1>
      <p className={styles.pageSubtitle}>{labels.subtitle}</p>

      <div className={styles.formCard}>
        {state === "created" && (
          <div className={`${styles.alert} ${styles.alertSuccess}`} role="status">
            {labels.success}
          </div>
        )}
        {formError && (
          <div className={`${styles.alert} ${styles.alertError}`} role="alert">
            {formError}
          </div>
        )}

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <Field id="title" label={labels.taskTitle} required error={errors.title}>
            <input
              {...control("title")}
              className={`${styles.fieldInput} ${errors.title ? styles.fieldInputError : ""}`}
              type="text"
              maxLength={TITLE_MAX_LENGTH}
              placeholder={labels.taskTitlePlaceholder}
            />
          </Field>

          <Field id="description" label={labels.description} required error={errors.description}>
            <textarea
              {...control("description")}
              className={`${styles.fieldInput} ${styles.fieldTextarea} ${errors.description ? styles.fieldInputError : ""}`}
              rows={4}
              maxLength={DESCRIPTION_MAX_LENGTH}
              placeholder={labels.descriptionPlaceholder}
            />
          </Field>

          <div className={styles.fieldRow}>
            <Field id="projectId" label={labels.project} icon={<BriefcaseIcon size={14} />} required error={errors.projectId}>
              <div className={`${styles.selectWrapper} ${errors.projectId ? styles.selectWrapperError : ""}`}>
                <select {...control("projectId")} className={styles.fieldSelect}>
                  <option value="">{labels.selectProject}</option>
                  {projects.map((project) => (
                    <option key={project.projectId} value={project.projectId}>
                      {project.name}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={14} className={styles.selectChevron} />
              </div>
            </Field>

            <Field id="assigneeId" label={labels.assignee} icon={<UserIcon size={14} />} required error={errors.assigneeId}>
              <div className={`${styles.selectWrapper} ${errors.assigneeId ? styles.selectWrapperError : ""}`}>
                <select {...control("assigneeId")} className={styles.fieldSelect} disabled={assignees.length === 0}>
                  <option value="">{assigneePlaceholder}</option>
                  {assignees.map((developer) => (
                    <option key={developer.developerId} value={developer.developerId}>
                      {developer.fullName}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={14} className={styles.selectChevron} />
              </div>
            </Field>
          </div>

          <div className={styles.fieldRow}>
            <Field id="priority" label={labels.priority}>
              <div className={styles.selectWrapper}>
                <span className={`${styles.priorityDot} ${priorityDots[values.priority]}`} />
                <select {...control("priority")} className={`${styles.fieldSelect} ${styles.fieldSelectPadded}`}>
                  {TASK_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {t.taskPriority[priority]}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={14} className={styles.selectChevron} />
              </div>
            </Field>

            <Field id="status" label={labels.status}>
              <div className={styles.selectWrapper}>
                <select {...control("status")} className={styles.fieldSelect}>
                  {TASK_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {t.taskStatus[status]}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={14} className={styles.selectChevron} />
              </div>
            </Field>
          </div>

          <div className={styles.field} role="group" aria-labelledby="complexity-label">
            <span id="complexity-label" className={styles.fieldLabel}>
              {labels.complexity} <span className={styles.required}>*</span>
            </span>
            <div className={styles.complexityPicker}>
              {labels.complexityLevels.map((label, index) => {
                const level = index + 1;
                const isActive = values.estimatedComplexity === level;
                return (
                  <button
                    key={level}
                    type="button"
                    className={`${styles.complexityBtn} ${isActive ? styles.active : ""}`}
                    aria-label={`${level}: ${label}`}
                    aria-pressed={isActive}
                    onClick={() => update("estimatedComplexity", level)}
                  >
                    {level}
                  </button>
                );
              })}
              <span className={styles.complexityLabel}>{labels.complexityLevels[values.estimatedComplexity - 1]}</span>
            </div>
          </div>

          <Field id="dueDate" label={labels.dueDate} required error={errors.dueDate}>
            <div className={`${styles.dateWrapper} ${errors.dueDate ? styles.dateWrapperError : ""}`}>
              <CalendarIcon size={16} />
              <input
                {...control("dueDate")}
                className={`${styles.fieldInput} ${styles.fieldInputDate}`}
                type="date"
                min={addDays(today, 1)}
              />
            </div>
          </Field>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>
              {t.attachments.label} <span className={styles.optionalLabel}>({t.attachments.optional})</span>
            </span>
            <AttachmentPicker
              files={files}
              maxFiles={ATTACHMENTS_PER_TASK}
              disabled={state !== "idle"}
              onChange={setFiles}
              onError={setFilesError}
            />
            {filesError && <span className={styles.fieldError}>{filesError}</span>}
          </div>

          <div className={styles.formActions}>
            <Link href={backHref} className={`${styles.btn} ${styles.btnCancel}`}>
              {labels.cancel}
            </Link>
            <button type="submit" className={`${styles.btn} ${styles.btnSubmit}`} disabled={state !== "idle"}>
              {state === "submitting" ? (
                <>
                  <span className={styles.spinner} /> {labels.creating}
                </>
              ) : (
                <>
                  <PlusIcon size={16} /> {labels.create}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
