import { Suspense } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Languages,
  Percent,
  TrendingUp,
  UserX,
  Users,
} from "lucide-react";
import { ExportStatusButton } from "@/components/dashboard/export-status-button";
import { PlacementChartsLazy } from "@/components/dashboard/placement-charts-lazy";
import {
  CategorySummaryTable,
  SectionSummaryTable,
} from "@/components/dashboard/section-summary-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { StatisticsView } from "@/components/placement/statistics-view";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_BATCH_YEAR, SECTIONS } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listCompanyStatistics, type CompanyStatisticsResult } from "@/services/company.service";
import {
  getDashboardSummary,
  type CategorySummaryRow,
  type PlacementOverviewData,
  type PlacementPercentageData,
  type SectionSummaryResult,
} from "@/services/dashboard.service";

const EMPTY_OVERVIEW: PlacementOverviewData = {
  totalStudents: 0,
  placedCount: 0,
  nonPlacedCount: 0,
  interestedCount: 0,
  notInterestedCount: 0,
  japaneseTrainingCount: 0,
  totalOffers: 0,
  totalCompanies: 0,
  missingStatus: 0,
};

const EMPTY_PERCENTAGE: PlacementPercentageData = {
  placedCount: 0,
  totalStrength: 0,
  interestedPool: 0,
  percentage: 0,
};

const EMPTY_COUNTS = {
  placed: 0,
  nonPlaced: 0,
  interested: 0,
  notInterested: 0,
  japaneseTraining: 0,
  totalStrength: 0,
};

const EMPTY_SUMMARY: SectionSummaryResult = {
  rows: SECTIONS.map((section) => ({ section, ...EMPTY_COUNTS })),
  totals: EMPTY_COUNTS,
};

const EMPTY_CATEGORIES: CategorySummaryRow[] = [];

/** Five equal columns on wide screens; the 5th card spans the row on 2-column screens. */
const KPI_GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5";
const LAST_KPI = "sm:col-span-2 xl:col-span-1";

const formatLpa = (v: number | null) => (v !== null ? `${v.toFixed(2)} LPA` : "—");

function DashboardCoreSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-border bg-white p-4 shadow-xs">
        {[0, 1].map((row) => (
          <div key={row} className={KPI_GRID}>
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className={`h-[116px] rounded-xl ${idx === 4 ? LAST_KPI : ""}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-[340px] rounded-2xl lg:col-span-7" />
        <Skeleton className="h-[340px] rounded-2xl lg:col-span-5" />
      </div>
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}

const EMPTY_STATISTICS: CompanyStatisticsResult = {
  companies: [],
  overview: {
    totalOffers: 0,
    uniqueStudentsPlaced: 0,
    companiesVisited: 0,
    highestPackageLpa: null,
    lowestPackageLpa: null,
    averagePackageLpa: null,
    multiOfferStudents: 0,
  },
};

async function DashboardCoreSection({
  batchId,
  batchYear,
}: {
  batchId: string | null;
  batchYear: number;
}) {
  const [{ summary, overview, percentageData, categories }, statsResult] = batchId
    ? await Promise.all([
        getDashboardSummary(batchId),
        listCompanyStatistics(batchId),
      ])
    : [
        {
          summary: EMPTY_SUMMARY,
          overview: EMPTY_OVERVIEW,
          percentageData: EMPTY_PERCENTAGE,
          categories: EMPTY_CATEGORIES,
        },
        EMPTY_STATISTICS,
      ];

  return (
    <>
      {overview.missingStatus > 0 && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>{overview.missingStatus}</strong>{" "}
            {overview.missingStatus === 1 ? "student has" : "students have"} no placement
            status assigned. Assign statuses so section totals reconcile.
          </span>
        </div>
      )}

      {/* 1. KPI cards — row 1 mirrors the STATUS sheet columns, row 2 the STATISTICS sheet */}
      <section
        aria-label="Key figures"
        className="space-y-4 rounded-2xl border border-border bg-white p-4 shadow-xs"
      >
        <div className={KPI_GRID}>
          <StatCard
            title="Total Strength"
            value={overview.totalStudents}
            subtitle={`Batch ${batchYear}`}
            icon={Users}
            tone="blue"
            href="/master-data"
          />
          <StatCard
            title="Placed"
            value={overview.placedCount}
            subtitle={`of ${percentageData.interestedPool} interested students`}
            icon={CheckCircle2}
            tone="green"
            href="/placed"
          />
          <StatCard
            title="Non Placed"
            value={overview.nonPlacedCount + overview.interestedCount}
            subtitle="Active & eligible"
            icon={Clock}
            tone="violet"
            href="/non-placed"
          />
          <StatCard
            title="Japanese Training"
            value={overview.japaneseTrainingCount}
            subtitle="Japanese training track"
            icon={Languages}
            tone="rose"
            href="/japanese-training"
          />
          <StatCard
            title="Not Interested"
            value={overview.notInterestedCount}
            subtitle="Higher studies / other paths"
            icon={UserX}
            tone="slate"
            href="/not-interested"
            className={LAST_KPI}
          />
        </div>
        <div className={KPI_GRID}>
          <StatCard
            title="Placement %"
            value={`${percentageData.percentage.toFixed(2)}%`}
            subtitle="Placed ÷ Interested"
            icon={Percent}
            tone="green"
          />
          <StatCard
            title="Companies"
            value={statsResult.overview.companiesVisited}
            subtitle={`${overview.totalOffers} offers • ${statsResult.overview.multiOfferStudents} multi-offer`}
            icon={Building2}
            tone="violet"
            href="/recruitment"
          />
          <StatCard
            title="Highest Package"
            value={formatLpa(statsResult.overview.highestPackageLpa)}
            subtitle="Top CTC offered"
            icon={Award}
            tone="blue"
            href="/placed"
          />
          <StatCard
            title="Least Package"
            value={formatLpa(statsResult.overview.lowestPackageLpa)}
            subtitle="Minimum CTC offered"
            icon={ArrowDownRight}
            tone="orange"
            href="/placed"
          />
          <StatCard
            title="Average Package"
            value={formatLpa(statsResult.overview.averagePackageLpa)}
            subtitle="Offers with an annual CTC"
            icon={TrendingUp}
            tone="slate"
            href="/placed"
            className={LAST_KPI}
          />
        </div>
      </section>

      {/* 2. Graphs */}
      <PlacementChartsLazy
        sectionRows={summary.rows}
        overview={overview}
        percentage={percentageData.percentage}
        batchYear={batchYear}
      />

      {/* 3. Remaining Tables & Company Summary */}
      <SectionSummaryTable summary={summary} percentage={percentageData} />

      <CategorySummaryTable categories={categories} />

      <StatisticsView
        companies={statsResult.companies}
        overview={statsResult.overview}
        batchYear={batchYear}
        embedded
        showOverviewCards={false}
      />
    </>
  );
}

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;
  const batchId = activeBatch?.id ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="STATUS — Placement Dashboard"
        description={`Department of CSE placement overview for Batch ${batchYear}.`}
        actions={<ExportStatusButton />}
      />

      <Suspense fallback={<DashboardCoreSkeleton />}>
        <DashboardCoreSection batchId={batchId} batchYear={batchYear} />
      </Suspense>
    </div>
  );
}
