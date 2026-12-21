import { StatementsView } from "@/components/finance/StatementsView";
import { getToday } from "@/lib/server/env";
import { getContracts, getStatements } from "@/lib/server/finance";
import { requireFinance } from "@/lib/server/finance-page";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const { canEdit } = await requireFinance();
  const [statements, contracts] = await Promise.all([getStatements(), getContracts()]);
  return <StatementsView statements={statements} contracts={contracts} canEdit={canEdit} today={getToday()} />;
}
