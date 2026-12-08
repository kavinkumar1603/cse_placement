import { AlertTriangle, Building2, CheckCircle2, Clock, Users } from "lucide-react";
import { ExportStatusButton } from "@/components/dashboard/export-status-button";
import { PlacementCharts } from "@/components/dashboard/placement-charts";
import { SectionSummaryTable } from "@/components/dashboard/section-summary-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { DEFAULT_BATCH_YEAR, SECTIONS } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import {
  getOverview,
  getPercentage,
  getSectionSummary,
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

export default async function DashboardPage() {
  const [, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const [summary, overview, percentageData] = activeBatch
    ? await Promise.all([
        getSectionSummary(activeBatch.id),
        getOverview(activeBatch.id),
        getPercentage(activeBatch.id),
      ])
    : [EMPTY_SUMMARY, EMPTY_OVERVIEW, EMPTY_PERCENTAGE];

  return (
    <div className="space-y-6">
      <PageHeader
        title="STATUS — Placement Dashboard"
        description={`Department of CSE placement overview for Batch ${batchYear}.`}
        actions={<ExportStatusButton />}
      />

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Students"
          value={overview.totalStudents}
          subtitle={`Batch ${batchYear} (Sections A–D)`}
          icon={Users}
        />
        <StatCard
          title="Placed"
          value={overview.placedCount}
          subtitle={`${percentageData.percentage}% placement rate`}
          icon={CheckCircle2}
          iconClassName="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        />
        <StatCard
          title="Non-Placed"
          value={overview.nonPlacedCount}
          subtitle={`${overview.interestedCount} interested • ${overview.notInterestedCount} not interested`}
          icon={Clock}
          iconClassName="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
        />
        <StatCard
          title="Companies"
          value={overview.totalCompanies}
          subtitle={`${overview.totalOffers} total offers`}
          icon={Building2}
          iconClassName="bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
        />
      </div>

      <SectionSummaryTable summary={summary} percentage={percentageData.percentage} />

      <PlacementCharts sectionRows={summary.rows} overview={overview} />
    </div>
  );
}
