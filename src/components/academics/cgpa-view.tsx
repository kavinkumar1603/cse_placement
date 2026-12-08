"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, GraduationCap, Loader2, Pencil, Users, X } from "lucide-react";
import { toast } from "sonner";
import { updateSemesterRecordAction } from "@/app/(dashboard)/cgpa/actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExportButton } from "@/components/excel/export-button";
import { ImportButton } from "@/components/excel/import-button";
import { PageHeader } from "@/components/layout/page-header";
import { SectionTabs, type SectionFilterValue } from "@/components/placement/section-tabs";
import { DataTable, type DataTableColumn } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ARREAR_STATUSES } from "@/constants";
import { semesterRecordSchema } from "@/lib/validations/academic";
import type { CgpaStudentRow } from "@/services/academic.service";

interface CgpaViewProps {
  rows: CgpaStudentRow[];
  semester: number;
  batchYear: number;
}

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

function ArrearStatusBadge({ status, count }: { status: string | null; count: number }) {
  if (!status && count === 0) {
    return <span className="text-muted-foreground">—</span>;
  }
  const normalized = (status ?? "").toLowerCase();
  const hasStanding = count > 0 || normalized.includes("standing");

  return (
    <Badge
      variant="outline"
      className={
        hasStanding
          ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
      }
    >
      {status ?? (count > 0 ? "Standing Arrear" : "No Arrear")}
    </Badge>
  );
}

export function CgpaView({ rows, semester, batchYear }: CgpaViewProps) {
  const router = useRouter();
  const [sectionFilter, setSectionFilter] = useState<SectionFilterValue>("ALL");
  const [arrearFilter, setArrearFilter] = useState<string>("ALL");
  const [minCgpa, setMinCgpa] = useState("");
  const [maxCgpa, setMaxCgpa] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCgpa, setDraftCgpa] = useState("");
  const [draftArrearStatus, setDraftArrearStatus] = useState("No Arrear");
  const [draftStandingArrears, setDraftStandingArrears] = useState("0");
  const [isSaving, startSave] = useTransition();

  const filteredRows = useMemo(() => {
    const min = minCgpa.trim() !== "" ? Number(minCgpa) : null;
    const max = maxCgpa.trim() !== "" ? Number(maxCgpa) : null;

    return rows.filter((row) => {
      if (sectionFilter !== "ALL" && row.section !== sectionFilter) return false;
      if (
        arrearFilter !== "ALL" &&
        (row.arrearStatus ?? "").toLowerCase() !== arrearFilter.toLowerCase()
      ) {
        return false;
      }
      if (min !== null && !Number.isNaN(min) && (row.cgpa === null || row.cgpa < min)) {
        return false;
      }
      if (max !== null && !Number.isNaN(max) && (row.cgpa === null || row.cgpa > max)) {
        return false;
      }
      return true;
    });
  }, [rows, sectionFilter, arrearFilter, minCgpa, maxCgpa]);

  const startEditing = (row: CgpaStudentRow) => {
    setEditingId(row.studentId);
    setDraftCgpa(row.cgpa !== null ? String(row.cgpa) : "");
    setDraftArrearStatus(row.arrearStatus ?? "No Arrear");
    setDraftStandingArrears(String(row.standingArrears));
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  const saveEditing = (studentId: string) => {
    const payload = {
      studentId,
      semester,
      cgpa: draftCgpa,
      arrearStatus: draftArrearStatus,
      standingArrears: draftStandingArrears,
    };

    const parsed = semesterRecordSchema.safeParse(payload);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid CGPA or arrear value.");
      return;
    }

    startSave(async () => {
      const result = await updateSemesterRecordAction(parsed.data);
      if (!result.success) {
        toast.error(result.error ?? "Unable to save record.");
        return;
      }
      toast.success(`Semester ${semester} record saved.`);
      setEditingId(null);
    });
  };

  const columns: DataTableColumn<CgpaStudentRow>[] = [
    {
      id: "rollNo",
      header: "Roll No",
      cell: (row) => <span className="font-mono text-xs">{row.rollNo ?? "—"}</span>,
      sortValue: (row) => row.rollNo ?? "",
    },
    {
      id: "name",
      header: "Name",
      cell: (row) => {
        const initial = row.name.trim()[0]?.toUpperCase() ?? "S";
        return (
          <div className="flex items-center gap-2.5 font-semibold text-foreground">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#7367f0]/12 text-[11px] font-bold text-[#7367f0]">
              {initial}
            </span>
            <span>{row.name}</span>
          </div>
        );
      },
      sortValue: (row) => row.name,
    },
    {
      id: "gender",
      header: "Gender",
      cell: (row) => row.gender ?? "—",
    },
    {
      id: "tenth",
      header: "10 %",
      cell: (row) => (row.tenthPercent != null ? `${row.tenthPercent}%` : "—"),
      sortValue: (row) => row.tenthPercent ?? -1,
      align: "right",
    },
    {
      id: "twelfth",
      header: "12 %",
      cell: (row) => (row.twelfthPercent != null ? `${row.twelfthPercent}%` : "—"),
      sortValue: (row) => row.twelfthPercent ?? -1,
      align: "right",
    },
    {
      id: "diploma",
      header: "Diploma",
      cell: (row) => (row.diplomaPercent != null ? `${row.diplomaPercent}%` : "—"),
      sortValue: (row) => row.diplomaPercent ?? -1,
      align: "right",
    },
    {
      id: "cgpa",
      header: `Sem ${semester} CGPA`,
      align: "right",
      sortValue: (row) => row.cgpa ?? -1,
      cell: (row) => {
        if (editingId === row.studentId) {
          return (
            <Input
              type="number"
              step="0.01"
              min="0"
              max="10"
              value={draftCgpa}
              onChange={(e) => setDraftCgpa(e.target.value)}
              aria-label="CGPA"
              className="ml-auto h-8 w-24 text-right"
              disabled={isSaving}
            />
          );
        }
        return (
          <span className="font-semibold">
            {row.cgpa != null ? row.cgpa.toFixed(2) : "—"}
          </span>
        );
      },
    },
    {
      id: "arrearStatus",
      header: "Arrear Status",
      cell: (row) => {
        if (editingId === row.studentId) {
          return (
            <Select
              value={draftArrearStatus}
              onValueChange={(v) => setDraftArrearStatus(v ?? "No Arrear")}
              disabled={isSaving}
            >
              <SelectTrigger className="h-8 w-40" aria-label="Arrear status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ARREAR_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        }
        return <ArrearStatusBadge status={row.arrearStatus} count={row.standingArrears} />;
      },
    },
    {
      id: "standingArrears",
      header: "No of Standing Arrears",
      align: "right",
      sortValue: (row) => row.standingArrears,
      cell: (row) => {
        if (editingId === row.studentId) {
          return (
            <Input
              type="number"
              min="0"
              step="1"
              value={draftStandingArrears}
              onChange={(e) => setDraftStandingArrears(e.target.value)}
              aria-label="Number of standing arrears"
              className="ml-auto h-8 w-20 text-right"
              disabled={isSaving}
            />
          );
        }
        return row.standingArrears;
      },
    },
    {
      id: "actions",
      header: "Actions",
      align: "right",
      cell: (row) => {
        if (editingId === row.studentId) {
          return (
            <div className="inline-flex items-center justify-end gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => saveEditing(row.studentId)}
                disabled={isSaving}
                aria-label="Save CGPA row"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={cancelEditing}
                disabled={isSaving}
                aria-label="Cancel editing"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          );
        }
        return (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => startEditing(row)}
            aria-label={`Edit Semester ${semester} CGPA for ${row.name}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
        );
      },
    },
  ];

  const avgCgpa = useMemo(() => {
    const valid = rows.map((r) => r.cgpa).filter((v): v is number => v !== null);
    if (valid.length === 0) return "—";
    return (valid.reduce((sum, v) => sum + v, 0) / valid.length).toFixed(2);
  }, [rows]);
  const zeroArrearsCount = useMemo(
    () => rows.filter((r) => r.standingArrears === 0).length,
    [rows]
  );
  const withArrearsCount = useMemo(
    () => rows.filter((r) => r.standingArrears > 0).length,
    [rows]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="CGPA & Academic Records"
        description={`Batch ${batchYear} semester-wise CGPA and standing arrears (Semester ${semester}).`}
        actions={
          <>
            <Select
              value={String(semester)}
              onValueChange={(val) => {
                setEditingId(null);
                router.push(`/cgpa?semester=${val}`);
              }}
            >
              <SelectTrigger className="w-40 bg-white" aria-label="Select semester">
                <SelectValue>{`Semester ${semester}`}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {SEMESTERS.map((sem) => (
                  <SelectItem key={sem} value={String(sem)}>
                    Semester {sem}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ImportButton sheet="CGPA" label="Import CGPA" />
            <ExportButton
              sheet="cgpa"
              label="Export CGPA sheet"
              params={{
                semester: String(semester),
                section: sectionFilter,
                minCgpa: minCgpa || undefined,
                maxCgpa: maxCgpa || undefined,
                arrearStatus: arrearFilter,
              }}
            />
          </>
        }
      />

      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Students"
            value={rows.length}
            subtitle={`Semester ${semester}`}
            icon={Users}
            tone="blue"
          />
          <StatCard
            title="Average CGPA"
            value={avgCgpa}
            subtitle="Batch average"
            icon={GraduationCap}
            tone="violet"
          />
          <StatCard
            title="No Standing Arrears"
            value={zeroArrearsCount}
            subtitle="All-clear students"
            icon={CheckCircle2}
            tone="green"
          />
          <StatCard
            title="With Standing Arrears"
            value={withArrearsCount}
            subtitle="Active backlogs"
            icon={AlertCircle}
            tone="orange"
          />
        </div>
      </div>

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Semester {semester} Academic Records
            </CardTitle>
            <CardDescription>
              Edit CGPA and standing arrears inline or filter by section and score.
            </CardDescription>
          </div>
          <SectionTabs value={sectionFilter} onValueChange={setSectionFilter} />
        </CardHeader>
        <CardContent>
          <DataTable
            data={filteredRows}
        columns={columns}
        getRowKey={(row) => row.studentId}
        searchPlaceholder="Search by roll no or name..."
        searchableText={(row) => `${row.rollNo ?? ""} ${row.name} ${row.registerNo}`}
        filterSlot={
          <>
            <Input
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={minCgpa}
              onChange={(e) => setMinCgpa(e.target.value)}
              placeholder="Min CGPA"
              aria-label="Minimum CGPA"
              className="w-28"
            />
            <Input
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={maxCgpa}
              onChange={(e) => setMaxCgpa(e.target.value)}
              placeholder="Max CGPA"
              aria-label="Maximum CGPA"
              className="w-28"
            />
            <Select value={arrearFilter} onValueChange={(v) => setArrearFilter(v ?? "ALL")}>
              <SelectTrigger className="w-44" aria-label="Filter by arrear status">
                <SelectValue>
                  {arrearFilter === "ALL" ? "All Arrear Statuses" : arrearFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Arrear Statuses</SelectItem>
                {ARREAR_STATUSES.map((arrear) => (
                  <SelectItem key={arrear} value={arrear}>
                    {arrear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
        emptyTitle="No student academic records found"
        emptyDescription="Add students or import the CGPA Excel sheet to manage semester records."
      />
        </CardContent>
      </Card>
    </div>
  );
}
