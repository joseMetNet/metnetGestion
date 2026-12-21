import { ContractsView } from "@/components/finance/ContractsView";
import { getToday } from "@/lib/server/env";
import { getContracts } from "@/lib/server/finance";
import { getContractFormOptions, requireFinance } from "@/lib/server/finance-page";

export const dynamic = "force-dynamic";

export default async function ContractsPage() {
  const { canEdit } = await requireFinance();
  const [contracts, options] = await Promise.all([getContracts(), getContractFormOptions()]);
  return <ContractsView contracts={contracts} options={options} canEdit={canEdit} today={getToday()} />;
}
