import { EmployeesView } from "@/components/hr/EmployeesView";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { getTimeZone } from "@/lib/server/env";
import { getEmployees } from "@/lib/server/hr";
import { requireAccess } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function HumanResourcesPage() {
  const user = await requireAccess("HumanResources");

  return (
    <EmployeesView
      employees={await getEmployees()}
      canEdit={canAccess(user.permissions, "HumanResources", ACCESS_EDIT)}
      showContracts={canAccess(user.permissions, "Finance")}
      timeZone={getTimeZone()}
    />
  );
}
