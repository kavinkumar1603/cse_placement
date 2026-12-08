import { AlertTriangle, Building2, CheckCircle2, Clock, Users } from "lucide-react";
import { ExportStatusButton } from "@/components/dashboard/export-status-button";
import { PlacementCharts } from "@/components/dashboard/placement-charts";
import { RecruitmentOverviewPanel } from "@/components/dashboard/recruitment-overview-panel";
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
import { listDomains } from "@/services/domain.service";
import {
  getRecruitmentDashboardStats,
  listRecruitmentDrives,
} from "@/services/recruitment.service";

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

  const [summary, overview, percentageData, recruitmentStats, drives, domains] = activeBatch
    ? await Promise.all([
        getSectionSummary(activeBatch.id),
        getOverview(activeBatch.id),
        getPercentage(activeBatch.id),
        getRecruitmentDashboardStats(activeBatch.id),
        listRecruitmentDrives(activeBatch.id),
        listDomains(activeBatch.id),
      ])
    : [
        EMPTY_SUMMARY,
        EMPTY_OVERVIEW,
        EMPTY_PERCENTAGE,
        {
          activeDrivesCount: 0,
          totalApplications: 0,
          uniqueStudentsInRecruitment: 0,
          totalEliminations: 0,
          roundWiseSelections: [],
          companyWiseFinalSelections: [],
        },
        [],
        [],
      ];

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

      <PlacementCharts
        sectionRows={summary.rows}
        overview={overview}
        percentage={percentageData.percentage}
        batchYear={batchYear}
      />

      <SectionSummaryTable summary={summary} percentage={percentageData.percentage} />

      <RecruitmentOverviewPanel
        stats={recruitmentStats}
        drives={drives}
        domains={domains}
      />
    </div>
  );
}
