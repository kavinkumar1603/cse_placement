"use client";

import { useState } from "react";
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
import { CompanyDetailDrawer } from "@/components/placement/company-detail-drawer";
import { CompanyFormDialog } from "@/components/placement/company-form-dialog";
import { DataTable, type DataTableColumn } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import type { CompanyStatisticRow, StatisticsOverview } from "@/services/company.service";

interface StatisticsViewProps {
  companies: CompanyStatisticRow[];
  overview: StatisticsOverview;
  batchYear: number;
}

function formatLpa(value: number | null): string {
  return value !== null ? `${value.toFixed(2)} LPA` : "—";
}

export function StatisticsView({ companies, overview, batchYear }: StatisticsViewProps) {
  const [selectedCompany, setSelectedCompany] = useState<CompanyStatisticRow | null>(null);
  const [editingCompany, setEditingCompany] = useState<{ id: string; name: string } | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const indexedRows = companies.map((company, index) => ({
    ...company,
    sNo: index + 1,
  }));

  const columns: DataTableColumn<CompanyStatisticRow & { sNo: number }>[] = [
    {
      id: "sNo",
      header: "S No",
      cell: (row) => row.sNo,
      sortValue: (row) => row.sNo,
      align: "right",
      className: "w-16",
    },
    {
      id: "companyName",
      header: "Name of the Company",
      cell: (row) => (
        <button
          type="button"
          onClick={() => setSelectedCompany(row)}
          className="font-medium text-left hover:underline focus-visible:outline-none focus-visible:underline"
        >
          {row.companyName}
        </button>
      ),
      sortValue: (row) => row.companyName,
    },
    {
      id: "totalOffers",
      header: "Total Offers",
      cell: (row) => <span className="font-semibold">{row.totalOffers}</span>,
      sortValue: (row) => row.totalOffers,
      align: "right",
    },
    {
      id: "uniqueStudents",
      header: "Unique Students",
      cell: (row) => row.uniqueStudents,
      sortValue: (row) => row.uniqueStudents,
      align: "right",
    },
    {
      id: "highestPackage",
      header: "Highest Package",
      cell: (row) => formatLpa(row.highestPackageLpa),
      sortValue: (row) => row.highestPackageLpa ?? -1,
      align: "right",
    },
    {
      id: "averagePackage",
      header: "Average Package",
      cell: (row) => formatLpa(row.averagePackageLpa),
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
            size="sm"
            onClick={() => setSelectedCompany(row)}
            aria-label={`View offers for ${row.companyName}`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditingCompany({ id: row.companyId, name: row.companyName })}
            aria-label={`Edit ${row.companyName}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="STATISTICS — Company Offers"
        description={`Company-wise offer summary and package metrics for Batch ${batchYear}.`}
        actions={
          <>
            <ImportButton sheet="PLACED" label="Import Offers" />
            <ExportButton sheet="statistics" label="Export STATISTICS sheet" />
            <Button type="button" onClick={() => setIsAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add Company
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          title="Total Offers"
          value={overview.totalOffers}
          icon={BriefcaseBusiness}
        />
        <StatCard
          title="Unique Students"
          value={overview.uniqueStudentsPlaced}
          subtitle="Distinct placed"
          icon={UserCheck}
          iconClassName="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        />
        <StatCard
          title="Companies Visited"
          value={overview.companiesVisited}
          icon={Building2}
          iconClassName="bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
        />
        <StatCard
          title="Highest Package"
          value={formatLpa(overview.highestPackageLpa)}
          icon={Award}
        />
        <StatCard
          title="Average Package"
          value={formatLpa(overview.averagePackageLpa)}
          icon={TrendingUp}
        />
        <StatCard
          title="Multiple Offers"
          value={overview.multiOfferStudents}
          subtitle="Students with 2+ offers"
          icon={Users}
        />
      </div>

      <DataTable
        data={indexedRows}
        columns={columns}
        getRowKey={(row) => row.companyId}
        searchPlaceholder="Search companies..."
        searchableText={(row) => row.companyName}
        emptyTitle="No company offers recorded yet"
        emptyDescription="Import the PLACED sheet or add placement offers to see company statistics."
      />

      <CompanyDetailDrawer
        company={selectedCompany}
        onOpenChange={(open) => {
          if (!open) setSelectedCompany(null);
        }}
      />

      <CompanyFormDialog open={isAddOpen} onOpenChange={setIsAddOpen} />

      <CompanyFormDialog
        open={Boolean(editingCompany)}
        onOpenChange={(open) => {
          if (!open) setEditingCompany(null);
        }}
        company={editingCompany}
      />
    </div>
  );
}
