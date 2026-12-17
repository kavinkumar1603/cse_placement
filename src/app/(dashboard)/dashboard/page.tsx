import { Suspense } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  TrendingUp,
  UserX,
  Users,
} from "lucide-react";
import { ExportStatusButton } from "@/components/dashboard/export-status-button";
import { PlacementChartsLazy } from "@/components/dashboard/placement-charts-lazy";
import { SectionSummaryTable } from "@/components/dashboard/section-summary-table";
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
  totalOffers: 0,
  totalCompanies: 0,
  missingStatus: 0,
};

const EMPTY_PERCENTAGE: PlacementPercentageData = {
  placedCount: 0,
  totalStrength: 0,
  percentage: 0,
};

const EMPTY_SUMMARY: SectionSummaryResult = {
  rows: SECTIONS.map((section) => ({
    section,
    placed: 0,
    nonPlaced: 0,
    interested: 0,
    notInterested: 0,
    totalStrength: 0,
  })),
  totals: {
    placed: 0,
    nonPlaced: 0,
    interested: 0,
    notInterested: 0,
    totalStrength: 0,
  },
};

function DashboardCoreSkeleton() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-2xl" />
          ))}
        </div>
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
  const [{ summary, overview, percentageData }, statsResult] = batchId
    ? await Promise.all([
        getDashboardSummary(batchId),
        listCompanyStatistics(batchId),
      ])
    : [
        {
          summary: EMPTY_SUMMARY,
          overview: EMPTY_OVERVIEW,
          percentageData: EMPTY_PERCENTAGE,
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

      {/* 1. All Count / KPI Cards in a single division (Row 1: Student Tally, Row 2: Company & Package Metrics) */}
      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Students"
            value={overview.totalStudents}
            subtitle={`Batch ${batchYear} (A–D)`}
            icon={Users}
            tone="blue"
            href="/master-data"
          />
          <StatCard
            title="Placed"
            value={overview.placedCount}
            subtitle={`${percentageData.percentage}% • ${overview.totalOffers} total offers`}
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
            title="Not Interested"
            value={overview.notInterestedCount}
            subtitle="Higher studies / other paths"
            icon={UserX}
            tone="orange"
            href="/not-interested"
          />
          <StatCard
            title="Companies Visited"
            value={statsResult.overview.companiesVisited}
            subtitle={`${statsResult.overview.multiOfferStudents} multi-offer students`}
            icon={Building2}
            tone="violet"
            href="/recruitment"
          />
          <StatCard
            title="Highest Package"
            value={
              statsResult.overview.highestPackageLpa !== null
                ? `${statsResult.overview.highestPackageLpa.toFixed(2)} LPA`
                : "—"
            }
            subtitle="Top CTC offered"
            icon={Award}
            tone="green"
            href="/placed"
          />
          <StatCard
            title="Least Package"
            value={
              statsResult.overview.lowestPackageLpa !== null
                ? `${statsResult.overview.lowestPackageLpa.toFixed(2)} LPA`
                : "—"
            }
            subtitle="Minimum CTC offered"
            icon={ArrowDownRight}
            tone="orange"
            href="/placed"
          />
          <StatCard
            title="Average Package"
            value={
              statsResult.overview.averagePackageLpa !== null
                ? `${statsResult.overview.averagePackageLpa.toFixed(2)} LPA`
                : "—"
            }
            subtitle="Across all offers"
            icon={TrendingUp}
            tone="blue"
            href="/placed"
          />
        </div>
      </div>

      {/* 2. Graphs */}
      <PlacementChartsLazy
        sectionRows={summary.rows}
        overview={overview}
        percentage={percentageData.percentage}
        batchYear={batchYear}
      />

      {/* 3. Remaining Tables & Company Summary */}
      <SectionSummaryTable summary={summary} percentage={percentageData.percentage} />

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
