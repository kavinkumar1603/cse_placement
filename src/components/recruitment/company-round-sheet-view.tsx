"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardList, Clock, ExternalLink, Pencil, XCircle } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExportButton } from "@/components/excel/export-button";
import { PageHeader } from "@/components/layout/page-header";
import {
  EditRoundDecisionDialog,
  type RoundDecisionTarget,
} from "@/components/recruitment/edit-round-decision-dialog";
import { DataTable, type DataTableColumn } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ROUND_RESULTS,
  ROUND_RESULT_META,
  SECTIONS,
  type RoundResult,
  type Section,
} from "@/constants";
import type { CompanyRoundSheetRow } from "@/services/recruitment.service";

interface CompanyRoundSheetViewProps {
  rows: CompanyRoundSheetRow[];
  batchYear: number;
  /** Rendered inside the Company Round Sheet tabs: no page header of its own. */
  embedded?: boolean;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return iso.slice(0, 10);
}

/** Students still in a drive stay "in progress"; only recorded eliminations count as eliminated. */
function getSheetResult(result: RoundResult): RoundResult {
  return result;
}

export function CompanyRoundSheetView({
  rows,
  batchYear,
  embedded = false,
}: CompanyRoundSheetViewProps) {
  const router = useRouter();
  const [companyFilter, setCompanyFilter] = useState<string>("ALL");
  const [resultFilter, setResultFilter] = useState<RoundResult | "ALL">("ALL");
  const [sectionFilter, setSectionFilter] = useState<Section | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [editTarget, setEditTarget] = useState<RoundDecisionTarget | null>(null);

  const companies = useMemo(
    () => Array.from(new Set(rows.map((r) => r.companyName))).sort((a, b) => a.localeCompare(b)),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const effectiveResult = getSheetResult(r.currentResult);
      if (companyFilter !== "ALL" && r.companyName !== companyFilter) return false;
      if (resultFilter !== "ALL" && effectiveResult !== resultFilter) return false;
      if (sectionFilter !== "ALL" && r.section !== sectionFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.registerNo.toLowerCase().includes(q) ||
        (r.rollNo ?? "").toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.jobRole.toLowerCase().includes(q) ||
        (r.eliminatedRoundName ?? "").toLowerCase().includes(q) ||
        (r.currentRoundName ?? "").toLowerCase().includes(q) ||
        (r.remarks ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, companyFilter, resultFilter, sectionFilter, search]);

  const counts = useMemo(() => {
    let eliminated = 0;
    let selected = 0;
    let inProgress = 0;
    for (const r of filteredRows) {
      const effectiveResult = getSheetResult(r.currentResult);
      if (effectiveResult === "ELIMINATED") eliminated += 1;
      else if (effectiveResult === "FINALLY_SELECTED") selected += 1;
      else if (effectiveResult !== "WITHDRAWN") inProgress += 1;
    }
    return {
      total: filteredRows.length,
      eliminated,
      selected,
      inProgress,
    };
  }, [filteredRows]);

  const indexedRows = useMemo(
    () => filteredRows.map((row, idx) => ({ ...row, sNo: idx + 1 })),
    [filteredRows]
  );

  const columns = useMemo<DataTableColumn<CompanyRoundSheetRow & { sNo: number }>[]>(
    () => [
      {
        id: "sNo",
        header: "#",
        cell: (row) => <span className="text-xs font-medium text-muted-foreground">{row.sNo}</span>,
        className: "w-12",
      },
      {
        id: "studentName",
        header: "Student",
        cell: (row) => (
          <div>
            <p className="font-semibold text-foreground">{row.studentName}</p>
            <p className="text-xs text-muted-foreground">
              {row.registerNo}
              {row.rollNo ? ` • ${row.rollNo}` : ""}
            </p>
          </div>
        ),
        sortValue: (row) => row.studentName,
      },
      {
        id: "section",
        header: "Sec",
        cell: (row) => <span className="font-medium">{row.section}</span>,
        sortValue: (row) => row.section,
      },
      {
        id: "cgpa",
        header: "CGPA",
        align: "right",
        cell: (row) => (
          <span className="tabular-nums font-medium">
            {row.cgpa !== null ? row.cgpa.toFixed(2) : "—"}
          </span>
        ),
        sortValue: (row) => row.cgpa ?? -1,
      },
      {
        id: "companyName",
        header: "Company & Drive",
        cell: (row) => (
          <div>
            <Link
              href={`/recruitment/${row.driveId}`}
              className="inline-flex items-center gap-1 font-semibold text-foreground hover:text-[#7367f0]"
            >
              <span>{row.companyName}</span>
              <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
            </Link>
            <p className="text-xs text-muted-foreground">{row.jobRole}</p>
          </div>
        ),
        sortValue: (row) => row.companyName,
      },
      {
        id: "round",
        header: "Round / Eliminated In",
        cell: (row) => {
          const effectiveResult = getSheetResult(row.currentResult);
          const roundName = row.eliminatedRoundName ?? row.currentRoundName;
          const roundOrder = row.eliminatedRoundOrder ?? row.currentRoundOrder;
          if (effectiveResult === "ELIMINATED" && roundName) {
            return (
              <div>
                <p className="font-medium text-rose-700">
                  {roundOrder ? `R${roundOrder}: ${roundName}` : roundName}
                </p>
                <p className="text-[11px] text-muted-foreground">Eliminated round</p>
              </div>
            );
          }
          if (row.currentRoundName) {
            return (
              <span className="text-sm text-foreground">
                {row.currentRoundOrder
                  ? `R${row.currentRoundOrder}: ${row.currentRoundName}`
                  : row.currentRoundName}
              </span>
            );
          }
          return <span className="text-muted-foreground">—</span>;
        },
        sortValue: (row) =>
          row.eliminatedRoundOrder ?? row.currentRoundOrder ?? 0,
      },
      {
        id: "currentResult",
        header: "Result",
        cell: (row) => {
          const meta = ROUND_RESULT_META[getSheetResult(row.currentResult)];
          return (
            <Badge variant="outline" className={meta.badgeClassName}>
              {meta.label}
            </Badge>
          );
        },
        sortValue: (row) => getSheetResult(row.currentResult),
      },
      {
        id: "eliminatedAt",
        header: "Eliminated Date",
        cell: (row) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatDate(row.eliminatedAt)}
          </span>
        ),
        sortValue: (row) => row.eliminatedAt ?? "",
      },
      {
        id: "remarks",
        header: "Remarks",
        cell: (row) => (
          <span className="block max-w-52 truncate text-xs text-muted-foreground" title={row.remarks ?? ""}>
            {row.remarks || "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        cell: (row) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-lg px-2 text-xs text-[#7367f0] hover:bg-[#7367f0]/10"
            onClick={() =>
              setEditTarget({
                studentId: row.studentId,
                studentName: row.studentName,
                registerNo: row.registerNo,
                rollNo: row.rollNo,
                driveId: row.driveId,
                driveTitle: row.driveTitle,
                companyName: row.companyName,
              })
            }
          >
            <Pencil className="mr-1 h-3 w-3" aria-hidden="true" />
            Edit
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="flex justify-end">
          <ExportButton
            sheet="company-round-sheet"
            label="Export Round Sheet"
            params={{
              company: companyFilter !== "ALL" ? companyFilter : undefined,
              result: resultFilter !== "ALL" ? resultFilter : undefined,
              section: sectionFilter !== "ALL" ? sectionFilter : undefined,
              search: search.trim() || undefined,
            }}
            className="rounded-xl"
          />
        </div>
      ) : (
        <PageHeader
          title="Company Round Sheet"
          description={`Track company-wise round outcomes, eliminations, and selections for Batch ${batchYear}.`}
          actions={
            <ExportButton
              sheet="company-round-sheet"
              label="Export Round Sheet"
              params={{
                company: companyFilter !== "ALL" ? companyFilter : undefined,
                result: resultFilter !== "ALL" ? resultFilter : undefined,
                section: sectionFilter !== "ALL" ? sectionFilter : undefined,
                search: search.trim() || undefined,
              }}
              className="rounded-xl"
            />
          }
        />
      )}

      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Records"
            value={counts.total}
            subtitle={`Batch ${batchYear} applications`}
            icon={ClipboardList}
            tone="blue"
          />
          <StatCard
            title="Rejected / Eliminated"
            value={counts.eliminated}
            subtitle="Eliminated across rounds"
            icon={XCircle}
            tone="orange"
          />
          <StatCard
            title="In Progress"
            value={counts.inProgress}
            subtitle="Pending / shortlisted / cleared"
            icon={Clock}
            tone="violet"
          />
          <StatCard
            title="Finally Selected"
            value={counts.selected}
            subtitle="Offers converted"
            icon={CheckCircle2}
            tone="green"
          />
        </div>
      </div>

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold tracking-tight">
            Round-wise Company Participation ({filteredRows.length})
          </CardTitle>
          <CardDescription>
            Filter by company, round outcome (including rejected/eliminated), or section, then export to Excel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={indexedRows}
            columns={columns}
            getRowKey={(row) => row.applicationId}
            searchPlaceholder="Search student, register no, company, round..."
            searchValue={search}
            onSearchChange={setSearch}
            filterSlot={
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={companyFilter}
                  onValueChange={(val) => setCompanyFilter(val ?? "ALL")}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue>
                      {companyFilter === "ALL" ? "All Companies" : companyFilter}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Companies</SelectItem>
                    {companies.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={resultFilter}
                  onValueChange={(val) => setResultFilter((val ?? "ALL") as RoundResult | "ALL")}
                >
                  <SelectTrigger className="w-44">
                    <SelectValue>
                      {resultFilter === "ALL"
                        ? "All Results"
                        : ROUND_RESULT_META[resultFilter].label}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Results</SelectItem>
                    {ROUND_RESULTS.map((res) => (
                      <SelectItem key={res} value={res}>
                        {ROUND_RESULT_META[res].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={sectionFilter}
                  onValueChange={(val) => setSectionFilter((val ?? "ALL") as Section | "ALL")}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue>
                      {sectionFilter === "ALL" ? "All Sections" : `Section ${sectionFilter}`}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Sections</SelectItem>
                    {SECTIONS.map((sec) => (
                      <SelectItem key={sec} value={sec}>
                        Section {sec}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
            emptyTitle="No round records found"
            emptyDescription="Add applicants to recruitment drives and update round results to see their round-by-round outcomes here."
          />
        </CardContent>
      </Card>

      <EditRoundDecisionDialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        target={editTarget}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
