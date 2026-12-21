export const MODULES = [
  "Dashboard",
  "Projects",
  "Team",
  "Settings",
  "Finance",
  "HumanResources",
  "Marketing",
] as const;
export type ModuleCode = (typeof MODULES)[number];

export type RoleCode = string;

export const ACCESS_NONE = 0;
export const ACCESS_VIEW = 1;
export const ACCESS_EDIT = 2;
export const ACCESS_LEVELS = [ACCESS_NONE, ACCESS_VIEW, ACCESS_EDIT] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export type Permissions = Record<ModuleCode, AccessLevel>;
export type PermissionOverrides = Partial<Record<ModuleCode, AccessLevel>>;
export type RoleDefaults = Record<RoleCode, Permissions>;

export const MODULE_HOME: Partial<Record<ModuleCode, string>> = {
  Dashboard: "/dashboard",
  Projects: "/projects",
  Team: "/team",
  Settings: "/settings",
  Finance: "/finance",
  HumanResources: "/human-resources",
  Marketing: "/marketing",
};

export function isModuleCode(value: unknown): value is ModuleCode {
  return MODULES.some((moduleCode) => moduleCode === value);
}

export function isAccessLevel(value: unknown): value is AccessLevel {
  return ACCESS_LEVELS.some((level) => level === value);
}

export function emptyPermissions(): Permissions {
  return Object.fromEntries(MODULES.map((moduleCode) => [moduleCode, ACCESS_NONE])) as Permissions;
}

export function canAccess(permissions: Permissions, moduleCode: ModuleCode, level: AccessLevel = ACCESS_VIEW): boolean {
  return permissions[moduleCode] >= level;
}

export function getHomePath(permissions: Permissions): string | null {
  const moduleCode = MODULES.find((item) => MODULE_HOME[item] && canAccess(permissions, item));
  return moduleCode ? (MODULE_HOME[moduleCode] ?? null) : null;
}

export function resolvePermissions(defaults: Permissions, overrides: PermissionOverrides): Permissions {
  return Object.fromEntries(MODULES.map((moduleCode) => [moduleCode, overrides[moduleCode] ?? defaults[moduleCode]])) as Permissions;
}

export function isWithin(permissions: Permissions, limit: Permissions): boolean {
  return MODULES.every((moduleCode) => permissions[moduleCode] <= limit[moduleCode]);
}

export function canManageTeam(permissions: Permissions): boolean {
  return canAccess(permissions, "Team", ACCESS_EDIT);
}

export function getAssignableRoles<T extends { permissions: Permissions }>(actor: Permissions, roles: T[]): T[] {
  return roles.filter((role) => isWithin(role.permissions, actor));
}
