import { ImportsView } from "@/components/excel/imports-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listImportHistory } from "@/services/import.service";

export default async function ImportsPage() {
  const [, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;
  const history = activeBatch ? await listImportHistory(activeBatch.id) : [];

  return <ImportsView initialHistory={history} batchYear={batchYear} />;
}
