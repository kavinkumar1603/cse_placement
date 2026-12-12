import { CompanyRoundSheetView } from "@/components/recruitment/company-round-sheet-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listCompanyRoundSheet } from "@/services/recruitment.service";

export default async function CompanyRoundSheetPage() {
  const [, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const rows = activeBatch ? await listCompanyRoundSheet(activeBatch.id) : [];

  return <CompanyRoundSheetView rows={rows} batchYear={batchYear} />;
}
