import type { Dictionary } from "@/i18n/dictionaries";
import { isValidDate } from "@/lib/dates";
import { PROJECT_STATUSES, type ProjectInput } from "@/types";

export const PROJECT_NAME_MAX_LENGTH = 100;

export type ProjectFieldErrors = Partial<Record<keyof ProjectInput, string>>;

type ValidationResult = { success: true; data: ProjectInput } | { success: false; errors: ProjectFieldErrors };

export function validateProject(input: unknown, messages: Dictionary["validation"]): ValidationResult {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const errors: ProjectFieldErrors = {};

  const name = typeof values.name === "string" ? values.name.trim() : "";
  const clientName = typeof values.clientName === "string" ? values.clientName.trim() : "";
  const startDate = typeof values.startDate === "string" ? values.startDate : "";
  const endDate = typeof values.endDate === "string" ? values.endDate : "";
  const status = PROJECT_STATUSES.find((item) => item === values.status);

  if (!name || name.length > PROJECT_NAME_MAX_LENGTH) errors.name = messages.projectNameRequired;
  if (!clientName || clientName.length > PROJECT_NAME_MAX_LENGTH) errors.clientName = messages.clientNameRequired;
  if (!isValidDate(startDate)) errors.startDate = messages.startDateRequired;
  if (!isValidDate(endDate)) errors.endDate = messages.endDateRequired;
  else if (isValidDate(startDate) && endDate < startDate) errors.endDate = messages.endDateBeforeStart;
  if (!status) errors.status = messages.projectStatusInvalid;

  if (Object.keys(errors).length > 0 || !status) return { success: false, errors };
  return { success: true, data: { name, clientName, startDate, endDate, status } };
}
