import type { Dictionary } from "@/i18n/dictionaries";
import { INCIDENT_STATUSES, TASK_PRIORITIES, type IncidentInput, type IncidentStatus, type TaskPriority } from "@/types";

export const INCIDENT_TITLE_MIN_LENGTH = 3;
export const INCIDENT_TITLE_MAX_LENGTH = 150;
export const INCIDENT_DESCRIPTION_MAX_LENGTH = 2000;
export const INCIDENT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const INCIDENT_MAX_IMAGES = 6;

export type IncidentFieldErrors = Partial<Record<keyof IncidentInput | "images", string>>;

type ValidationResult = { success: true; data: IncidentInput } | { success: false; errors: IncidentFieldErrors };

function isPriority(value: unknown): value is TaskPriority {
  return TASK_PRIORITIES.some((priority) => priority === value);
}

export function isIncidentStatus(value: unknown): value is IncidentStatus {
  return INCIDENT_STATUSES.some((status) => status === value);
}

export function validateIncident(input: unknown, messages: Dictionary["validation"]): ValidationResult {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const errors: IncidentFieldErrors = {};

  const title = typeof values.title === "string" ? values.title.trim() : "";
  const description = typeof values.description === "string" ? values.description.trim() : "";
  const rawProject = values.projectId;
  const projectId = rawProject === null || rawProject === undefined || rawProject === "" ? null : Number(rawProject);

  if (title.length < INCIDENT_TITLE_MIN_LENGTH || title.length > INCIDENT_TITLE_MAX_LENGTH) {
    errors.title = messages.incidentTitleLength(INCIDENT_TITLE_MIN_LENGTH, INCIDENT_TITLE_MAX_LENGTH);
  }
  if (!description) errors.description = messages.descriptionRequired;
  else if (description.length > INCIDENT_DESCRIPTION_MAX_LENGTH) {
    errors.description = messages.descriptionLength(INCIDENT_DESCRIPTION_MAX_LENGTH);
  }
  if (!isPriority(values.priority)) errors.priority = messages.priorityInvalid(TASK_PRIORITIES.join(", "));
  if (projectId !== null && (!Number.isInteger(projectId) || projectId < 1)) errors.projectId = messages.projectInvalid;

  if (Object.keys(errors).length > 0 || !isPriority(values.priority)) return { success: false, errors };
  return { success: true, data: { title, description, priority: values.priority, projectId } };
}
