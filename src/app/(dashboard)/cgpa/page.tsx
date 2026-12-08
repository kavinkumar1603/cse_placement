import { CgpaView } from "@/components/academics/cgpa-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { listAcademicRecords } from "@/services/academic.service";
import { getActiveBatch } from "@/services/batch.service";

interface CgpaPageProps {
  searchParams: Promise<{ semester?: string }>;
}

export default async function CgpaPage({ searchParams }: CgpaPageProps) {
  const [, activeBatch, resolvedParams] = await Promise.all([
    requireStaff(),
    getActiveBatch(),
    searchParams,
  ]);

  const parsedSem = Number.parseInt(resolvedParams.semester ?? "5", 10);
  const semester =
    Number.isInteger(parsedSem) && parsedSem >= 1 && parsedSem <= 8 ? parsedSem : 5;
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const rows = activeBatch
    ? await listAcademicRecords(activeBatch.id, semester)
    : [];

  return <CgpaView rows={rows} semester={semester} batchYear={batchYear} />;
}
