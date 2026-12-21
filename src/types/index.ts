import type { PermissionOverrides, Permissions, RoleCode } from "@/lib/permissions";
import type { RoleTier } from "@/lib/roles";

export const TASK_STATUSES = ["ToDo", "InProgress", "Blocked", "Completed"] as const;
export const TASK_PRIORITIES = ["Low", "Medium", "High"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export const PROJECT_STATUSES = ["Planned", "InProgress", "Completed"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Dates without a time are "YYYY-MM-DD"; timestamps are ISO 8601 in UTC. */
export interface Task {
  taskId: number;
  title: string;
  description: string;
  assigneeName: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedComplexity: number;
  dueDate: string;
  completionDate: string | null;
  createdAt: string;
}

export interface CreateTaskInput {
  projectId: number;
  title: string;
  description: string;
  assigneeId: number;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedComplexity: number;
  dueDate: string;
}

export interface User {
  userId: number;
  fullName: string;
  email: string;
  roleCode: RoleCode;
  roleTier: RoleTier;
  permissions: Permissions;
}

export interface TeamMember {
  userId: number | null;
  developerId: number | null;
  firstName: string;
  lastName: string;
  email: string;
  roleCode: RoleCode | null;
  isActive: boolean;
  lastLoginAt: string | null;
  overrides: PermissionOverrides;
}

export interface Developer {
  developerId: number;
  fullName: string;
  email: string;
}

export interface ProjectHealth {
  projectId: number;
  name: string;
  clientName: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  memberCount: number;
  totalTasks: number;
  openTasks: number;
  completedTasks: number;
}

export interface ProjectInput {
  name: string;
  clientName: string;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
}

export interface ProjectMember {
  developerId: number;
  fullName: string;
  email: string;
  isActive: boolean;
  openTasks: number;
  otherProjects: string[];
}

export interface DeveloperWorkload {
  developerId: number;
  developerName: string;
  openTasksCount: number;
  averageEstimatedComplexity: number | null;
}

export interface DeveloperDelayRisk {
  developerId: number;
  developerName: string;
  openTasksCount: number;
  avgDelayDays: number;
  nearestDueDate: string | null;
  latestDueDate: string | null;
  predictedCompletionDate: string | null;
  highRiskFlag: 0 | 1;
}

export const INCIDENT_STATUSES = ["Open", "InProgress", "Resolved"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export interface IncidentImage {
  imageId: number;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface Incident {
  incidentId: number;
  title: string;
  description: string;
  status: IncidentStatus;
  priority: TaskPriority;
  projectId: number | null;
  projectName: string | null;
  createdBy: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  imageCount: number;
  coverImageId: number | null;
}

export interface IncidentDetail extends Incident {
  images: IncidentImage[];
}

export interface IncidentInput {
  title: string;
  description: string;
  priority: TaskPriority;
  projectId: number | null;
}
