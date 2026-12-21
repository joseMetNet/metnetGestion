import { notFound } from "next/navigation";
import { ContractDetailView } from "@/components/finance/ContractDetailView";
import { getToday } from "@/lib/server/env";
import { getContract, getStatements } from "@/lib/server/finance";
import { getContractFormOptions, requireFinance } from "@/lib/server/finance-page";

export const dynamic = "force-dynamic";

export default async function ContractPage({ params }: PageProps<"/finance/contracts/[id]">) {
  const { canEdit } = await requireFinance();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const contract = await getContract(Number(id));
  if (!contract) notFound();
  const [statements, options] = await Promise.all([getStatements(contract.contractId), getContractFormOptions()]);

  return <ContractDetailView contract={contract} statements={statements} options={options} canEdit={canEdit} today={getToday()} />;
}
