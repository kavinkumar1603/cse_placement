"use client";

import { useCallback, useDeferredValue, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { CheckCircle2, Clock, Eye, Pencil, Plus, RefreshCw, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { deleteStudentAction } from "@/app/(dashboard)/non-placed/actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExportButton } from "@/components/excel/export-button";
import { ImportButton } from "@/components/excel/import-button";
import { PageHeader } from "@/components/layout/page-header";
import { SectionTabs, type SectionFilterValue } from "@/components/placement/section-tabs";
import { StatusBadge } from "@/components/placement/status-badge";

const ConfirmDialog = dynamic(
  () => import("@/components/layout/confirm-dialog").then((m) => m.ConfirmDialog),
  { ssr: false }
);
const StatusChangeDialog = dynamic(
  () => import("@/components/students/status-change-dialog").then((m) => m.StatusChangeDialog),
  { ssr: false }
);
const StudentFormDialog = dynamic(
  () => import("@/components/students/student-form-dialog").then((m) => m.StudentFormDialog),
  { ssr: false }
);
const StudentProfileDrawer = dynamic(
  () => import("@/components/students/student-profile-drawer").then((m) => m.StudentProfileDrawer),
  { ssr: false }
);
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
import type { StudentListItem } from "@/services/student.service";

interface NonPlacedViewProps {
  students: StudentListItem[];
  canDelete: boolean;
  batchYear: number;
  /** "japanese_training" renders the Japanese training sheet (same columns as NON_PLACED). */
  variant?: "non_placed" | "japanese_training";
}

const VARIANT_COPY = {
  non_placed: {
    title: "NON_PLACED Students",
    description: (year: number) => `Batch ${year} students awaiting placement.`,
    importSheet: "NON_PLACED",
    importLabel: "Import NON_PLACED",
    exportSheet: "non-placed",
    exportLabel: "Export NON_PLACED sheet",
    totalTitle: "Total Awaiting",
    poolTitle: "Non-Placed",
    poolSubtitle: "Active pool",
    cardTitle: "Eligible & Awaiting Students",
    emptyTitle: "No non-placed students match these filters",
    emptyDescription: "Add a student or import the NON_PLACED Excel sheet.",
  },
  japanese_training: {
    title: "Japanese Training Students",
    description: (year: number) => `Batch ${year} students on the Japanese training track.`,
    importSheet: "JAPANESE_TRAINING",
    importLabel: "Import Japanese training",
    exportSheet: "japanese-training",
    exportLabel: "Export Japanese training sheet",
    totalTitle: "Total Students",
    poolTitle: "Japanese Training",
    poolSubtitle: "Training track",
    cardTitle: "Japanese Training Students",
    emptyTitle: "No Japanese training students match these filters",
    emptyDescription: "Add a student or import the Japanese training Excel sheet.",
  },
} as const;

export function NonPlacedView({
  students,
  canDelete,
  batchYear,
  variant = "non_placed",
}: NonPlacedViewProps) {
  const copy = VARIANT_COPY[variant];
  const [sectionFilter, setSectionFilter] = useState<SectionFilterValue>("ALL");
  const [arrearFilter, setArrearFilter] = useState<string>("ALL");
  const [minCgpa, setMinCgpa] = useState("");
  const [maxCgpa, setMaxCgpa] = useState("");
  const deferredMinCgpa = useDeferredValue(minCgpa);
  const deferredMaxCgpa = useDeferredValue(maxCgpa);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentListItem | null>(null);
  const [viewingStudent, setViewingStudent] = useState<StudentListItem | null>(null);
  const [statusStudent, setStatusStudent] = useState<StudentListItem | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentListItem | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const filteredStudents = useMemo(() => {
    const min = deferredMinCgpa.trim() !== "" ? Number(deferredMinCgpa) : null;
    const max = deferredMaxCgpa.trim() !== "" ? Number(deferredMaxCgpa) : null;

    return students.filter((student) => {
      if (sectionFilter !== "ALL" && student.section !== sectionFilter) return false;
      if (
        arrearFilter !== "ALL" &&
        (student.arrearStatus ?? "").toLowerCase() !== arrearFilter.toLowerCase()
      ) {
        return false;
      }
      if (min !== null && !Number.isNaN(min) && (student.cgpa === null || student.cgpa < min)) {
        return false;
      }
      if (max !== null && !Number.isNaN(max) && (student.cgpa === null || student.cgpa > max)) {
        return false;
      }
      return true;
    });
  }, [students, sectionFilter, arrearFilter, deferredMinCgpa, deferredMaxCgpa]);

  const handleConfirmDelete = () => {
    if (!deletingStudent) return;
    startDelete(async () => {
      const result = await deleteStudentAction(deletingStudent.id);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete student.");
        return;
      }
      toast.success("Student deleted.");
      setDeletingStudent(null);
    });
  };

  const searchableText = useCallback(
    (row: StudentListItem) =>
      `${row.name} ${row.registerNo} ${row.rollNo ?? ""} ${row.officialEmail ?? ""}`,
    []
  );

  const columns = useMemo<DataTableColumn<StudentListItem>[]>(() => [
    {
      id: "rollNo",
      header: "Roll No",
      cell: (row) => <span className="font-mono text-xs">{row.rollNo ?? "—"}</span>,
      sortValue: (row) => row.rollNo ?? "",
    },
    {
      id: "registerNo",
      header: "Register No",
      cell: (row) => <span className="font-mono text-xs">{row.registerNo}</span>,
      sortValue: (row) => row.registerNo,
    },
    {
      id: "name",
      header: "Name",
      cell: (row) => {
        const initial = row.name.trim()[0]?.toUpperCase() ?? "S";
        return (
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setViewingStudent(row)}
            className="flex items-center gap-2.5 text-left font-semibold text-foreground hover:text-[#7367f0] focus-visible:outline-none"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#7367f0]/12 text-[11px] font-bold text-[#7367f0]">
              {initial}
            </span>
            <span>{row.name}</span>
          </button>
        );
      },
      sortValue: (row) => row.name,
    },
    {
      id: "section",
      header: "Sec",
      cell: (row) => <Badge variant="outline">{row.section}</Badge>,
      sortValue: (row) => row.section,
    },
    {
      id: "category",
      header: "Category",
      cell: (row) => row.category ?? "—",
    },
    {
      id: "dob",
      header: "DOB",
      cell: (row) => row.dob ?? "—",
    },
    {
      id: "tenth",
      header: "10th %",
      cell: (row) => (row.tenthPercent != null ? `${row.tenthPercent}%` : "—"),
      sortValue: (row) => row.tenthPercent ?? -1,
      align: "right",
    },
    {
      id: "twelfth",
      header: "12th %",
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
      header: "CGPA",
      cell: (row) => (row.cgpa != null ? row.cgpa.toFixed(2) : "—"),
      sortValue: (row) => row.cgpa ?? -1,
      align: "right",
    },
    {
      id: "arrears",
      header: "Arrears",
      cell: (row) => row.historyOfArrear,
      sortValue: (row) => row.historyOfArrear,
      align: "right",
    },
    {
      id: "mobile",
      header: "Mobile",
      cell: (row) => row.mobileNo ?? "—",
    },
    {
      id: "email",
      header: "Email",
      cell: (row) => row.officialEmail ?? row.personalEmail ?? "—",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.status} />,
      sortValue: (row) => row.status,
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
            onClick={() => setViewingStudent(row)}
            aria-label={`View ${row.name}`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditingStudent(row)}
            aria-label={`Edit ${row.name}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStatusStudent(row)}
            aria-label={`Change status for ${row.name}`}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </Button>
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeletingStudent(row)}
              aria-label={`Delete ${row.name}`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ], [canDelete]);

  const zeroArrearCount = useMemo(
    () => students.filter((s) => s.standingArrears === 0).length,
    [students]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={copy.title}
        description={copy.description(batchYear)}
        actions={
          <>
            <ImportButton sheet={copy.importSheet} label={copy.importLabel} />
            <ExportButton
              sheet={copy.exportSheet}
              label={copy.exportLabel}
              params={{
                section: sectionFilter,
                minCgpa: minCgpa || undefined,
                maxCgpa: maxCgpa || undefined,
                arrearStatus: arrearFilter,
              }}
            />
            <Button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add Student
            </Button>
          </>
        }
      />

      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            title={copy.totalTitle}
            value={students.length}
            subtitle={`Batch ${batchYear}`}
            icon={Users}
            tone="blue"
          />
          <StatCard
            title={copy.poolTitle}
            value={students.length}
            subtitle={copy.poolSubtitle}
            icon={Clock}
            tone="orange"
          />
          <StatCard
            title="Zero Standing Arrears"
            value={zeroArrearCount}
            subtitle="Eligible without backlogs"
            icon={CheckCircle2}
            tone="green"
          />
        </div>
      </div>

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-3 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              {copy.cardTitle}
            </CardTitle>
            <CardDescription>
              Filter by section, CGPA range, or arrear status.
            </CardDescription>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SectionTabs value={sectionFilter} onValueChange={setSectionFilter} />
          </div>
        </CardHeader>

        <CardContent>
          <DataTable
            data={filteredStudents}
        columns={columns}
        getRowKey={(row) => row.id}
            searchPlaceholder="Search by name, roll no, or register no..."
            searchableText={searchableText}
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
        emptyTitle={copy.emptyTitle}
        emptyDescription={copy.emptyDescription}
      />
        </CardContent>
      </Card>

      {isAddOpen && (
        <StudentFormDialog open={isAddOpen} onOpenChange={setIsAddOpen} defaultStatus={variant} />
      )}

      {editingStudent && (
        <StudentFormDialog
          open={Boolean(editingStudent)}
          onOpenChange={(open) => {
            if (!open) setEditingStudent(null);
          }}
          student={editingStudent}
        />
      )}

      {viewingStudent && (
        <StudentProfileDrawer
          key={viewingStudent.id}
          student={viewingStudent}
          canDelete={canDelete}
          onOpenChange={(open) => {
            if (!open) setViewingStudent(null);
          }}
          onEdit={(s) => {
            setViewingStudent(null);
            setEditingStudent(s);
          }}
          onChangeStatus={(s) => {
            setViewingStudent(null);
            setStatusStudent(s);
          }}
        />
      )}

      {statusStudent && (
        <StatusChangeDialog
          student={statusStudent}
          onOpenChange={(open) => {
            if (!open) setStatusStudent(null);
          }}
        />
      )}

      {deletingStudent && (
        <ConfirmDialog
          open={Boolean(deletingStudent)}
          onOpenChange={(open) => {
            if (!open) setDeletingStudent(null);
          }}
          title="Delete Student"
          description={`Are you sure you want to permanently delete ${deletingStudent?.name} (${deletingStudent?.registerNo})?`}
          confirmLabel="Delete Student"
          variant="destructive"
          isLoading={isDeleting}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
