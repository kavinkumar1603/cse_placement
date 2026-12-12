"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Award,
  BriefcaseBusiness,
  Building2,
  Eye,
  Pencil,
  Plus,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExportButton } from "@/components/excel/export-button";
import { ImportButton } from "@/components/excel/import-button";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable, type DataTableColumn } from "@/components/tables/data-table";

const CompanyDetailDrawer = dynamic(
  () => import("@/components/placement/company-detail-drawer").then((m) => m.CompanyDetailDrawer),
  { ssr: false }
);
const CompanyFormDialog = dynamic(
  () => import("@/components/placement/company-form-dialog").then((m) => m.CompanyFormDialog),
  { ssr: false }
);
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CompanyStatisticRow, StatisticsOverview } from "@/services/company.service";

interface StatisticsViewProps {
  companies: CompanyStatisticRow[];
  overview: StatisticsOverview;
  batchYear: number;
  embedded?: boolean;
  showOverviewCards?: boolean;
}

function formatLpa(value: number | null): string {
  return value !== null ? `${value.toFixed(2)} LPA` : "—";
}

export function StatisticsOverviewCards({
  overview,
  batchYear,
}: {
  overview: StatisticsOverview;
  batchYear: number;
}) {
  return (
    <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total Offers"
          value={overview.totalOffers}
          subtitle={`Batch ${batchYear}`}
          icon={BriefcaseBusiness}
          tone="blue"
        />
        <StatCard
          title="Unique Students Placed"
          value={overview.uniqueStudentsPlaced}
          subtitle="Distinct placed"
          icon={UserCheck}
          tone="green"
        />
        <StatCard
          title="Companies Visited"
          value={overview.companiesVisited}
          subtitle="Recruiting partners"
          icon={Building2}
          tone="violet"
        />
        <StatCard
          title="Highest Package"
          value={formatLpa(overview.highestPackageLpa)}
          subtitle="Top CTC offered"
          icon={Award}
          tone="orange"
        />
        <StatCard
          title="Average Package"
          value={formatLpa(overview.averagePackageLpa)}
          subtitle="Across all offers"
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          title="Multiple Offers"
          value={overview.multiOfferStudents}
          subtitle="Students with 2+ offers"
          icon={Users}
          tone="blue"
        />
      </div>
    </div>
  );
}

export function StatisticsView({
  companies,
  overview,
  batchYear,
  embedded = false,
  showOverviewCards = true,
}: StatisticsViewProps) {
  const [selectedCompany, setSelectedCompany] = useState<CompanyStatisticRow | null>(null);
  const [editingCompany, setEditingCompany] = useState<{ id: string; name: string } | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const indexedRows = useMemo(
    () =>
      companies.map((company, index) => ({
        ...company,
        sNo: index + 1,
      })),
    [companies]
  );

  const columns = useMemo<DataTableColumn<CompanyStatisticRow & { sNo: number }>[]>(() => [
    {
      id: "sNo",
      header: "#",
      cell: (row) => (
        <span className="text-xs font-medium text-muted-foreground">{row.sNo}</span>
      ),
      align: "left",
      className: "w-14",
    },
    {
      id: "companyName",
      header: "Company",
      cell: (row) => {
        const initial = row.companyName.trim()[0]?.toUpperCase() ?? "C";
        return (
          <button
            type="button"
            onClick={() => setSelectedCompany(row)}
            className="flex items-center gap-3 text-left font-semibold text-foreground hover:text-[#7367f0] focus-visible:outline-none"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#7367f0]/12 text-xs font-bold text-[#7367f0]">
              {initial}
            </span>
            <span>{row.companyName}</span>
          </button>
        );
      },
      sortValue: (row) => row.companyName,
    },
    {
      id: "totalOffers",
      header: "Total Offers",
      cell: (row) => (
        <span className="inline-flex min-w-9 items-center justify-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
          {row.totalOffers}
        </span>
      ),
      sortValue: (row) => row.totalOffers,
      align: "right",
    },
    {
      id: "uniqueStudents",
      header: "Unique Students",
      cell: (row) => (
        <span className="inline-flex min-w-9 items-center justify-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          {row.uniqueStudents}
        </span>
      ),
      sortValue: (row) => row.uniqueStudents,
      align: "right",
    },
    {
      id: "highestPackage",
      header: "Highest Package",
      cell: (row) => (
        <span className="font-semibold text-foreground tabular-nums">
          {formatLpa(row.highestPackageLpa)}
        </span>
      ),
      sortValue: (row) => row.highestPackageLpa ?? -1,
      align: "right",
    },
    {
      id: "averagePackage",
      header: "Average Package",
      cell: (row) => (
        <span className="text-muted-foreground tabular-nums">
          {formatLpa(row.averagePackageLpa)}
        </span>
      ),
      sortValue: (row) => row.averagePackageLpa ?? -1,
      align: "right",
    },
    {
      id: "actions",
      header: "Actions",
      align: "right",
      cell: (row) => (
        <div className="inline-flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-amber-600 hover:bg-amber-50 hover:text-amber-700"
            onClick={() => setSelectedCompany(row)}
            aria-label={`View offers for ${row.companyName}`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-[#7367f0] hover:bg-[#7367f0]/10 hover:text-[#7367f0]"
            onClick={() => setEditingCompany({ id: row.companyId, name: row.companyName })}
            aria-label={`Edit ${row.companyName}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ], []);

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              STATISTICS — Company Offers
            </h2>
            <p className="text-sm text-muted-foreground">
              Company-wise offer summary and package metrics for Batch {batchYear}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ImportButton sheet="PLACED" label="Import Offers" />
            <ExportButton sheet="statistics" label="Export STATISTICS sheet" />
            <Button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add Company
            </Button>
          </div>
        </div>
      ) : (
        <PageHeader
          title="STATISTICS — Company Offers"
          description={`Company-wise offer summary and package metrics for Batch ${batchYear}.`}
          actions={
            <>
              <ImportButton sheet="PLACED" label="Import Offers" />
              <ExportButton sheet="statistics" label="Export STATISTICS sheet" />
              <Button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
              >
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Add Company
              </Button>
            </>
          }
        />
      )}

      {showOverviewCards && (
        <StatisticsOverviewCards overview={overview} batchYear={batchYear} />
      )}

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold tracking-tight">
            Company Offer Summary
          </CardTitle>
          <CardDescription>
            Click any company row or eye icon to inspect student-wise offers and packages.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={indexedRows}
            columns={columns}
            getRowKey={(row) => row.companyId}
            searchPlaceholder="Search companies..."
            searchableText={(row) => row.companyName}
            emptyTitle="No company offers recorded yet"
            emptyDescription="Import the PLACED sheet or add placement offers to see company statistics."
          />
        </CardContent>
      </Card>

      {selectedCompany && (
        <CompanyDetailDrawer
          key={selectedCompany.companyId}
          company={selectedCompany}
          onOpenChange={(open) => {
            if (!open) setSelectedCompany(null);
          }}
        />
      )}

      {isAddOpen && <CompanyFormDialog open={isAddOpen} onOpenChange={setIsAddOpen} />}

      {editingCompany && (
        <CompanyFormDialog
          open={Boolean(editingCompany)}
          onOpenChange={(open) => {
            if (!open) setEditingCompany(null);
          }}
          company={editingCompany}
        />
      )}
    </div>
  );
}
