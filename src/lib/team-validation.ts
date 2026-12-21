import type { Dictionary } from "@/i18n/dictionaries";
import type { RoleCode } from "@/lib/permissions";
import { isRoleCodeFormat } from "@/lib/roles";

export const NAME_MAX_LENGTH = 100;
export const TEAM_EMAIL_MAX_LENGTH = 100;

export interface NewUserInput {
  firstName: string;
  lastName: string;
  email: string;
  roleCode: RoleCode;
  developerId: number | null;
}

export type NewUserFieldErrors = Partial<Record<keyof NewUserInput, string>>;

type ValidationResult = { success: true; data: NewUserInput } | { success: false; errors: NewUserFieldErrors };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateNewUser(input: unknown, messages: Dictionary["validation"]): ValidationResult {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const errors: NewUserFieldErrors = {};

  const firstName = typeof values.firstName === "string" ? values.firstName.trim() : "";
  const lastName = typeof values.lastName === "string" ? values.lastName.trim() : "";
  const email = typeof values.email === "string" ? values.email.trim().toLowerCase() : "";
  const developerId = Number.isInteger(values.developerId) && (values.developerId as number) > 0 ? (values.developerId as number) : null;

  if (!firstName || firstName.length > NAME_MAX_LENGTH) errors.firstName = messages.firstNameRequired;
  if (!lastName || lastName.length > NAME_MAX_LENGTH) errors.lastName = messages.lastNameRequired;
  if (!EMAIL_PATTERN.test(email) || email.length > TEAM_EMAIL_MAX_LENGTH) errors.email = messages.emailInvalid;
  if (!isRoleCodeFormat(values.roleCode)) errors.roleCode = messages.roleRequired;

  if (Object.keys(errors).length > 0 || !isRoleCodeFormat(values.roleCode)) return { success: false, errors };
  return { success: true, data: { firstName, lastName, email, roleCode: values.roleCode, developerId } };
}
