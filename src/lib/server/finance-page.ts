import "server-only";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { getPartyOptions } from "./finance";
import { getProjects } from "./projects";
import { requireAccess } from "./session";

export async function requireFinance() {
  const user = await requireAccess("Finance");
  return { user, canEdit: canAccess(user.permissions, "Finance", ACCESS_EDIT) };
}

export async function getContractFormOptions() {
  const [parties, projects] = await Promise.all([getPartyOptions(), getProjects()]);
  return { ...parties, projects: projects.map(({ projectId, name }) => ({ projectId, name })) };
}
