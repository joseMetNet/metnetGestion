import type { Dictionary } from "@/i18n/dictionaries";
import { TASK_STATUSES, type Task, type TaskStatus } from "@/types";

export const TASK_NOTE_MAX_LENGTH = 1000;

export const ACTIVITY_KINDS = ["Comment", "StatusChange"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export interface BoardTask extends Task {
  projectId: number;
  projectName: string;
  assigneeId: number;
  noteCount: number;
  isOverdue: boolean;
  canWork: boolean;
}

export interface TaskActivity {
  activityId: number;
  kind: ActivityKind;
  body: string | null;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  authorName: string | null;
  isMine: boolean;
  createdAt: string;
}

export function isTaskStatus(value: unknown): value is TaskStatus {
  return TASK_STATUSES.some((status) => status === value);
}

export function parseNote(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateNote(value: unknown, messages: Dictionary["validation"]): { success: true; data: string } | { success: false; error: string } {
  const note = parseNote(value);
  if (!note) return { success: false, error: messages.noteRequired };
  if (note.length > TASK_NOTE_MAX_LENGTH) return { success: false, error: messages.maxLength(TASK_NOTE_MAX_LENGTH) };
  return { success: true, data: note };
}

export function validateStatusChange(
  input: unknown,
  messages: Dictionary["validation"],
): { success: true; data: { status: TaskStatus; note: string | null } } | { success: false; error: string } {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  if (!isTaskStatus(values.status)) return { success: false, error: messages.taskStatusInvalid };
  const note = parseNote(values.note);
  if (note.length > TASK_NOTE_MAX_LENGTH) return { success: false, error: messages.maxLength(TASK_NOTE_MAX_LENGTH) };
  return { success: true, data: { status: values.status, note: note || null } };
}
