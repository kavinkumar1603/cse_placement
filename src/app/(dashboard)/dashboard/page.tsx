import { Suspense } from "react";
import { AlertTriangle, Building2, CheckCircle2, Clock, Users } from "lucide-react";
import { ExportStatusButton } from "@/components/dashboard/export-status-button";
import { PlacementChartsLazy } from "@/components/dashboard/placement-charts-lazy";
import { RecruitmentOverviewPanel } from "@/components/dashboard/recruitment-overview-panel";
import { SectionSummaryTable } from "@/components/dashboard/section-summary-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_BATCH_YEAR, SECTIONS } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import {
  getDashboardSummary,
  type PlacementOverviewData,
  type PlacementPercentageData,
  type SectionSummaryResult,
} from "@/services/dashboard.service";
import { getRecruitmentDashboardOverview } from "@/services/recruitment.service";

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

async function DashboardCoreSection({
  batchId,
  batchYear,
}: {
  batchId: string | null;
  batchYear: number;
}) {
  const { summary, overview, percentageData } = batchId
    ? await getDashboardSummary(batchId)
    : {
        summary: EMPTY_SUMMARY,
        overview: EMPTY_OVERVIEW,
        percentageData: EMPTY_PERCENTAGE,
      };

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

      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Students"
            value={overview.totalStudents}
            subtitle={`Batch ${batchYear} (A–D)`}
            icon={Users}
            tone="green"
          />
          <StatCard
            title="Placed Students"
            value={overview.placedCount}
            subtitle={`${percentageData.percentage}% placement rate`}
            icon={CheckCircle2}
            tone="blue"
          />
          <StatCard
            title="Active / Non-Placed"
            value={overview.nonPlacedCount + overview.interestedCount}
            subtitle={`${overview.interestedCount} interested`}
            icon={Clock}
            tone="violet"
          />
          <StatCard
            title="Companies"
            value={overview.totalCompanies}
            subtitle={`${overview.totalOffers} total offers`}
            icon={Building2}
            tone="orange"
          />
        </div>
      </div>

      <PlacementChartsLazy
        sectionRows={summary.rows}
        overview={overview}
        percentage={percentageData.percentage}
        batchYear={batchYear}
      />

      <SectionSummaryTable summary={summary} percentage={percentageData.percentage} />
    </>
  );
}

async function RecruitmentOverviewSection({ batchId }: { batchId: string | null }) {
  const { stats, drives, domains } = batchId
    ? await getRecruitmentDashboardOverview(batchId)
    : {
        stats: {
          activeDrivesCount: 0,
          totalApplications: 0,
          uniqueStudentsInRecruitment: 0,
          totalEliminations: 0,
          roundWiseSelections: [],
          companyWiseFinalSelections: [],
        },
        drives: [],
        domains: [],
      };

  return <RecruitmentOverviewPanel stats={stats} drives={drives} domains={domains} />;
}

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

      <Suspense fallback={<Skeleton className="h-72 w-full rounded-2xl" />}>
        <RecruitmentOverviewSection batchId={batchId} />
      </Suspense>
    </div>
  );
}
