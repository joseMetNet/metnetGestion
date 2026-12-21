import { respond } from "@/lib/server/api";
import { getEmployees } from "@/lib/server/hr";

export const dynamic = "force-dynamic";

export function GET() {
  return respond({ module: "HumanResources" }, () => getEmployees());
}
