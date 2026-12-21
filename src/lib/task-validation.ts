import type { Dictionary } from "@/i18n/dictionaries";
import { isValidDate } from "@/lib/dates";
import { TASK_PRIORITIES, TASK_STATUSES, type CreateTaskInput } from "@/types";

export const TITLE_MIN_LENGTH = 3;
export const TITLE_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 300;

export type TaskFieldErrors = Partial<Record<keyof CreateTaskInput, string>>;

type ValidationResult =
  | { success: true; data: CreateTaskInput }
  | { success: false; errors: TaskFieldErrors };

// Upper bound of a SQL Server INT column.
const MAX_ID = 2_147_483_647;

function isId(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0 && (value as number) <= MAX_ID;
}

/** Shared by the form and the API. `today` is a "YYYY-MM-DD" date. */
export function validateCreateTask(
  input: unknown,
  today: string,
  messages: Dictionary["validation"],
): ValidationResult {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const errors: TaskFieldErrors = {};

  const title = typeof values.title === "string" ? values.title.trim() : "";
  const description = typeof values.description === "string" ? values.description.trim() : "";
  const dueDate = typeof values.dueDate === "string" ? values.dueDate : "";
  const status = TASK_STATUSES.find((item) => item === values.status);
  const priority = TASK_PRIORITIES.find((item) => item === values.priority);
  const { projectId, assigneeId, estimatedComplexity } = values;

  if (!title) errors.title = messages.titleRequired;
  else if (title.length < TITLE_MIN_LENGTH || title.length > TITLE_MAX_LENGTH)
    errors.title = messages.titleLength(TITLE_MIN_LENGTH, TITLE_MAX_LENGTH);

  if (!description) errors.description = messages.descriptionRequired;
  else if (description.length > DESCRIPTION_MAX_LENGTH)
    errors.description = messages.descriptionLength(DESCRIPTION_MAX_LENGTH);

  if (!isId(projectId)) errors.projectId = messages.projectRequired;
  if (!isId(assigneeId)) errors.assigneeId = messages.assigneeRequired;
  if (!status) errors.status = messages.statusInvalid(TASK_STATUSES.join(", "));
  if (!priority) errors.priority = messages.priorityInvalid(TASK_PRIORITIES.join(", "));

  const complexity = Number.isInteger(estimatedComplexity) ? (estimatedComplexity as number) : 0;
  if (complexity < 1 || complexity > 5)
    errors.estimatedComplexity = messages.complexityRange;

  if (!dueDate) errors.dueDate = messages.dueDateRequired;
  else if (!isValidDate(dueDate)) errors.dueDate = messages.dueDateInvalid;
  else if (dueDate <= today) errors.dueDate = messages.dueDateFuture;

  if (Object.keys(errors).length > 0 || !isId(projectId) || !isId(assigneeId) || !status || !priority) {
    return { success: false, errors };
  }

  return {
    success: true,
    data: { projectId, assigneeId, title, description, status, priority, estimatedComplexity: complexity, dueDate },
  };
}
