import { StatisticsView } from "@/components/placement/statistics-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listCompanyStatistics, type CompanyStatisticsResult } from "@/services/company.service";

const EMPTY_RESULT: CompanyStatisticsResult = {
  companies: [],
  overview: {
    totalOffers: 0,
    uniqueStudentsPlaced: 0,
    companiesVisited: 0,
    highestPackageLpa: null,
    averagePackageLpa: null,
    multiOfferStudents: 0,
  },
};

export default async function StatisticsPage() {
  const [, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;
  const result = activeBatch
    ? await listCompanyStatistics(activeBatch.id)
    : EMPTY_RESULT;

  return (
    <StatisticsView
      companies={result.companies}
      overview={result.overview}
      batchYear={batchYear}
    />
  );
}
