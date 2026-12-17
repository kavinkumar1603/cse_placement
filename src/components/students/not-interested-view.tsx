"use client";

import { useCallback, useDeferredValue, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { CheckCircle2, Eye, GraduationCap, Pencil, RefreshCw, Trash2, UserX } from "lucide-react";
import { toast } from "sonner";
import { deleteStudentAction } from "@/app/(dashboard)/non-placed/actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExportButton } from "@/components/excel/export-button";
import { ImportButton } from "@/components/excel/import-button";
import { PageHeader } from "@/components/layout/page-header";
import { SectionTabs, type SectionFilterValue } from "@/components/placement/section-tabs";

const ConfirmDialog = dynamic(
  () => import("@/components/layout/confirm-dialog").then((m) => m.ConfirmDialog),
  { ssr: false }
);
const EditAspirationsDialog = dynamic(
  () => import("@/components/students/edit-aspirations-dialog").then((m) => m.EditAspirationsDialog),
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
import type { StudentListItem } from "@/services/student.service";

interface NotInterestedViewProps {
  students: StudentListItem[];
  canDelete: boolean;
  batchYear: number;
}

export function NotInterestedView({
  students,
  canDelete,
  batchYear,
}: NotInterestedViewProps) {
  const [sectionFilter, setSectionFilter] = useState<SectionFilterValue>("ALL");
  const [aspirationSearch, setAspirationSearch] = useState("");
  const deferredAspirationSearch = useDeferredValue(aspirationSearch);

  const [viewingStudent, setViewingStudent] = useState<StudentListItem | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentListItem | null>(null);
  const [aspirationsStudent, setAspirationsStudent] = useState<StudentListItem | null>(null);
  const [statusStudent, setStatusStudent] = useState<StudentListItem | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentListItem | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const filteredStudents = useMemo(() => {
    const q = deferredAspirationSearch.trim().toLowerCase();
    return students.filter((student) => {
      if (sectionFilter !== "ALL" && student.section !== sectionFilter) return false;
      if (q && !(student.aspirations ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [students, sectionFilter, deferredAspirationSearch]);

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
      `${row.name} ${row.registerNo} ${row.rollNo ?? ""} ${row.aspirations ?? ""}`,
    []
  );

  const columns = useMemo<DataTableColumn<StudentListItem>[]>(() => [
    {
      id: "section",
      header: "Section",
      cell: (row) => <Badge variant="outline">CSE {row.section}</Badge>,
      sortValue: (row) => row.section,
    },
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
      id: "aspirations",
      header: "Aspirations",
      cell: (row) => row.aspirations ?? "—",
      sortValue: (row) => row.aspirations ?? "",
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
      id: "address",
      header: "Address",
      cell: (row) => (
        <span className="block max-w-48 truncate" title={row.address ?? undefined}>
          {row.address ?? "—"}
        </span>
      ),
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
            onClick={() => setAspirationsStudent(row)}
            aria-label={`Edit aspirations for ${row.name}`}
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

  const withAspirationsCount = useMemo(
    () => students.filter((s) => Boolean(s.aspirations?.trim())).length,
    [students]
  );
  const zeroArrearsCount = useMemo(
    () => students.filter((s) => s.standingArrears === 0).length,
    [students]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="NOT_INTERESTED Students"
        description={`Batch ${batchYear} students who opted out of campus placement (${students.length} total).`}
        actions={
          <>
            <ImportButton sheet="NOT_INTERESTED" label="Import NOT_INTERESTED" />
            <ExportButton
              sheet="not-interested"
              label="Export NOT_INTERESTED sheet"
              params={{ section: sectionFilter }}
            />
          </>
        }
      />

      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            title="Opted Out Students"
            value={students.length}
            subtitle={`Batch ${batchYear}`}
            icon={UserX}
            tone="violet"
          />
          <StatCard
            title="Recorded Aspirations"
            value={withAspirationsCount}
            subtitle="Higher studies / business"
            icon={GraduationCap}
            tone="blue"
          />
          <StatCard
            title="Zero Standing Arrears"
            value={zeroArrearsCount}
            subtitle="Clear academic record"
            icon={CheckCircle2}
            tone="green"
          />
        </div>
      </div>

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Not Interested Students List
            </CardTitle>
            <CardDescription>
              Track opt-out reasons, career aspirations, and academic profile.
            </CardDescription>
          </div>
          <SectionTabs value={sectionFilter} onValueChange={setSectionFilter} />
        </CardHeader>
        <CardContent>
          <DataTable
            data={filteredStudents}
            columns={columns}
            getRowKey={(row) => row.id}
            searchPlaceholder="Search by name, roll no, or register no..."
            searchableText={searchableText}
            filterSlot={
              <Input
                type="search"
                value={aspirationSearch}
                onChange={(e) => setAspirationSearch(e.target.value)}
                placeholder="Filter by aspirations..."
                aria-label="Filter by aspirations"
                className="w-56"
              />
            }
            emptyTitle="No not-interested students found"
            emptyDescription="Students marked as Not Interested will appear here."
          />
        </CardContent>
      </Card>

      {aspirationsStudent && (
        <EditAspirationsDialog
          student={aspirationsStudent}
          onOpenChange={(open) => {
            if (!open) setAspirationsStudent(null);
          }}
        />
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
