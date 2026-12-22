import type { Dictionary, Locale } from "@/i18n/dictionaries";
import { ACCESS_EDIT, isAccessLevel, MODULES, type Permissions, type RoleCode } from "@/lib/permissions";

export const ROLE_TIERS = ["SuperAdmin", "Admin", "Member"] as const;
export type RoleTier = (typeof ROLE_TIERS)[number];

export const OWNER_ROLE: RoleCode = "SuperAdmin";
export const ROLE_NAME_MIN_LENGTH = 2;
export const ROLE_NAME_MAX_LENGTH = 60;
export const ROLE_CODE_MAX_LENGTH = 30;

export interface RoleNames {
  nameEn: string;
  nameEs: string;
}

export interface RoleIdentity extends RoleNames {
  roleCode: RoleCode;
  tier: RoleTier;
}

export interface Role extends RoleIdentity {
  isSystem: boolean;
  hasDeveloperProfile: boolean;
  permissions: Permissions;
  userCount: number;
}

export interface RoleInput extends RoleNames {
  tier: RoleTier;
  hasDeveloperProfile: boolean;
  permissions: Permissions;
}

export type RoleFieldErrors = Partial<Record<keyof RoleInput, string>>;

type RoleValidation = { success: true; data: RoleInput } | { success: false; errors: RoleFieldErrors };

export function isRoleTier(value: unknown): value is RoleTier {
  return ROLE_TIERS.some((tier) => tier === value);
}

export function isRoleCodeFormat(value: unknown): value is RoleCode {
  return typeof value === "string" && value.length > 0 && value.length <= ROLE_CODE_MAX_LENGTH;
}

export function getRoleName(role: RoleNames, locale: Locale): string {
  return locale === "es" ? role.nameEs : role.nameEn;
}

export function getRoleLabel(role: RoleIdentity, locale: Locale, tiers: Dictionary["roleTiers"]): string {
  return role.tier === "Member" ? getRoleName(role, locale) : tiers[role.tier];
}

export function canDeleteRecords(user: { roleCode: RoleCode }): boolean {
  return user.roleCode === OWNER_ROLE;
}

export function needsDeveloperProfile(role: Pick<Role, "tier" | "hasDeveloperProfile">): boolean {
  return role.tier === "Member" || (role.tier === "Admin" && role.hasDeveloperProfile);
}

export function isOwnerPermissions(permissions: Permissions): boolean {
  return MODULES.every((moduleCode) => permissions[moduleCode] === ACCESS_EDIT);
}

export function validateRole(input: unknown, messages: Dictionary["validation"]): RoleValidation {
  const values = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const errors: RoleFieldErrors = {};
  const nameEn = typeof values.nameEn === "string" ? values.nameEn.trim().replace(/\s+/g, " ") : "";
  const nameEs = typeof values.nameEs === "string" ? values.nameEs.trim().replace(/\s+/g, " ") : "";
  const rawPermissions = (typeof values.permissions === "object" && values.permissions !== null ? values.permissions : {}) as Record<
    string,
    unknown
  >;

  const validName = (name: string) => name.length >= ROLE_NAME_MIN_LENGTH && name.length <= ROLE_NAME_MAX_LENGTH;
  if (!validName(nameEs)) errors.nameEs = messages.roleNameEs;
  if (!validName(nameEn)) errors.nameEn = messages.roleNameEn;
  if (!isRoleTier(values.tier)) errors.tier = messages.roleTierRequired;
  if (!MODULES.every((moduleCode) => isAccessLevel(rawPermissions[moduleCode]))) errors.permissions = messages.rolePermissions;

  if (Object.keys(errors).length > 0 || !isRoleTier(values.tier)) return { success: false, errors };
  const permissions = Object.fromEntries(MODULES.map((moduleCode) => [moduleCode, rawPermissions[moduleCode]])) as Permissions;
  const hasDeveloperProfile = values.tier === "Admin" && values.hasDeveloperProfile === true;
  return { success: true, data: { nameEn, nameEs, tier: values.tier, hasDeveloperProfile, permissions } };
}

export function toRoleCode(name: string): string {
  const code = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1).toLowerCase())
    .join("")
    .slice(0, ROLE_CODE_MAX_LENGTH - 3);
  return /^[A-Za-z]/.test(code) ? code : `Role${code}`.slice(0, ROLE_CODE_MAX_LENGTH - 3);
}
