import { ImportsView } from "@/components/excel/imports-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import type { ImportableSheetType } from "@/lib/excel/sheet-config";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listImportHistory } from "@/services/import.service";

interface ImportsPageProps {
  searchParams: Promise<{ mode?: string; sheet?: string }>;
}

const VALID_SHEETS = new Set<ImportableSheetType>([
  "NON_PLACED",
  "NOT_INTERESTED",
  "PLACED",
  "CGPA",
]);

export default async function ImportsPage({ searchParams }: ImportsPageProps) {
  const [, activeBatch, params] = await Promise.all([
    requireStaff(),
    getActiveBatch(),
    searchParams,
  ]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;
  const history = activeBatch ? await listImportHistory(activeBatch.id) : [];

  const initialMode = params.mode === "single" ? "single" : "full";
  const initialSheetType = VALID_SHEETS.has(params.sheet as ImportableSheetType)
    ? (params.sheet as ImportableSheetType)
    : "NON_PLACED";

  return (
    <ImportsView
      initialHistory={history}
      batchYear={batchYear}
      initialMode={initialMode}
      initialSheetType={initialSheetType}
    />
  );
}
