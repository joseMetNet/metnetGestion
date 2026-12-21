import { CompaniesView } from "@/components/finance/CompaniesView";
import { getCompanies } from "@/lib/server/finance";
import { requireFinance } from "@/lib/server/finance-page";

export const dynamic = "force-dynamic";

export default async function CompaniesPage() {
  const { canEdit } = await requireFinance();
  return <CompaniesView companies={await getCompanies()} canEdit={canEdit} />;
}
