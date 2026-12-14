"use client";

import { useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { deleteStudentsAction } from "@/app/(dashboard)/non-placed/actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExportButton } from "@/components/excel/export-button";
import { ConfirmDialog } from "@/components/layout/confirm-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { SectionTabs, type SectionFilterValue } from "@/components/placement/section-tabs";
import { DataTable, type DataTableColumn } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SELECTABLE_PLACEMENT_STATUSES,
  STATUS_META,
  type PlacementStatus,
} from "@/constants";
import type { StudentListItem } from "@/services/student.service";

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

interface MasterDataViewProps {
  students: StudentListItem[];
  canDelete: boolean;
  batchYear: number;
}

export function MasterDataView({ students, canDelete, batchYear }: MasterDataViewProps) {
  const router = useRouter();
  const [section, setSection] = useState<SectionFilterValue>("ALL");
  const [statusFilter, setStatusFilter] = useState<PlacementStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [viewingStudent, setViewingStudent] = useState<StudentListItem | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentListItem | null>(null);
  const [statusStudent, setStatusStudent] = useState<StudentListItem | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [removeTarget, setRemoveTarget] = useState<{ ids: string[]; label: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();

  const handleConfirmRemove = () => {
    if (!removeTarget || removeTarget.ids.length === 0) return;
    const idsToDelete = removeTarget.ids;
    startDelete(async () => {
      const res = await deleteStudentsAction(idsToDelete);
      if (!res.success) {
        toast.error(res.error ?? "Unable to remove student(s).");
        return;
      }
      toast.success(`Removed ${res.data?.deletedCount ?? idsToDelete.length} student(s).`);
      setSelectedStudentIds((prev) => prev.filter((id) => !idsToDelete.includes(id)));
      setRemoveTarget(null);
      router.refresh();
    });
  };

  const counts = useMemo(() => {
    let placed = 0;
    let nonPlaced = 0;
    let notInterested = 0;
    for (const s of students) {
      if (s.status === "placed") placed += 1;
      else if (s.status === "not_interested") notInterested += 1;
      else nonPlaced += 1;
    }
    return {
      total: students.length,
      placed,
      nonPlaced,
      notInterested,
    };
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (section !== "ALL" && s.section !== section) return false;
      if (statusFilter !== "ALL") {
        if (statusFilter === "non_placed") {
          if (s.status !== "non_placed" && s.status !== "interested") return false;
        } else if (s.status !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.registerNo.toLowerCase().includes(q) ||
        (s.rollNo ?? "").toLowerCase().includes(q) ||
        (s.officialEmail ?? "").toLowerCase().includes(q) ||
        (s.mobileNo ?? "").toLowerCase().includes(q)
      );
    });
  }, [students, section, statusFilter, search]);

  const indexedRows = useMemo(
    () => filtered.map((s, idx) => ({ ...s, sNo: idx + 1 })),
    [filtered]
  );

  const selectedIdSet = useMemo(() => new Set(selectedStudentIds), [selectedStudentIds]);
  const allFilteredSelected =
    indexedRows.length > 0 && indexedRows.every((r) => selectedIdSet.has(r.id));

  const columns = useMemo<DataTableColumn<StudentListItem & { sNo: number }>[]>(
    () => [
      ...(canDelete
        ? [
            {
              id: "select",
              header: (
                <Checkbox
                  checked={allFilteredSelected}
                  onCheckedChange={(c) => {
                    if (c === true) {
                      setSelectedStudentIds(indexedRows.map((r) => r.id));
                    } else {
                      setSelectedStudentIds([]);
                    }
                  }}
                  aria-label="Select all students"
                />
              ),
              cell: (row: StudentListItem & { sNo: number }) => (
                <Checkbox
                  checked={selectedIdSet.has(row.id)}
                  onCheckedChange={(c) =>
                    setSelectedStudentIds((prev) =>
                      c === true ? [...prev, row.id] : prev.filter((id) => id !== row.id)
                    )
                  }
                  aria-label={`Select ${row.name}`}
                />
              ),
              className: "w-10",
            },
          ]
        : []),
      {
        id: "sNo",
        header: "S No",
        cell: (row) => <span className="text-xs font-medium text-muted-foreground">{row.sNo}</span>,
        className: "w-14",
      },
      {
        id: "rollNo",
        header: "Roll No",
        cell: (row) => <span className="font-mono text-xs">{row.rollNo ?? ""}</span>,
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
        header: "Student Name",
        cell: (row) => (
          <button
            type="button"
            onClick={() => setViewingStudent(row)}
            className="whitespace-nowrap text-left font-semibold text-foreground hover:text-[#7367f0] focus-visible:outline-none"
          >
            {row.name}
          </button>
        ),
        sortValue: (row) => row.name,
      },
      {
        id: "section",
        header: "Section",
        cell: (row) => <span className="font-medium">{row.section}</span>,
        sortValue: (row) => row.section,
      },
      {
        id: "category",
        header: "Category",
        cell: (row) => <span className="text-xs">{row.category ?? ""}</span>,
        sortValue: (row) => row.category ?? "",
      },
      {
        id: "dob",
        header: "DOB",
        cell: (row) => <span className="whitespace-nowrap text-xs tabular-nums">{row.dob ?? ""}</span>,
        sortValue: (row) => row.dob ?? "",
      },
      {
        id: "tenthPercent",
        header: "10th %",
        align: "right",
        cell: (row) => (
          <span className="text-xs tabular-nums">
            {row.tenthPercent !== null ? row.tenthPercent : ""}
          </span>
        ),
        sortValue: (row) => row.tenthPercent ?? -1,
      },
      {
        id: "tenthBoard",
        header: "10th Board of Study",
        cell: (row) => <span className="whitespace-nowrap text-xs">{row.tenthBoard ?? ""}</span>,
        sortValue: (row) => row.tenthBoard ?? "",
      },
      {
        id: "twelfthPercent",
        header: "12th %",
        align: "right",
        cell: (row) => (
          <span className="text-xs tabular-nums">
            {row.twelfthPercent !== null ? row.twelfthPercent : ""}
          </span>
        ),
        sortValue: (row) => row.twelfthPercent ?? -1,
      },
      {
        id: "twelfthBoard",
        header: "12th Board of Study",
        cell: (row) => <span className="whitespace-nowrap text-xs">{row.twelfthBoard ?? ""}</span>,
        sortValue: (row) => row.twelfthBoard ?? "",
      },
      {
        id: "diplomaPercent",
        header: "DIPLOMA",
        align: "right",
        cell: (row) => (
          <span className="text-xs tabular-nums">
            {row.diplomaPercent !== null ? row.diplomaPercent : ""}
          </span>
        ),
        sortValue: (row) => row.diplomaPercent ?? -1,
      },
      {
        id: "cgpa",
        header: "CGPA upto 5th sem",
        align: "right",
        cell: (row) => (
          <span className="tabular-nums font-semibold">
            {row.cgpa !== null ? row.cgpa.toFixed(2) : ""}
          </span>
        ),
        sortValue: (row) => row.cgpa ?? -1,
      },
      {
        id: "historyOfArrear",
        header: "History Of Arrear",
        align: "right",
        cell: (row) => (
          <span className="text-xs tabular-nums">{row.historyOfArrear}</span>
        ),
        sortValue: (row) => row.historyOfArrear,
      },
      {
        id: "hostellerDayscholar",
        header: "Hosteller/Dayscholars",
        cell: (row) => (
          <span className="whitespace-nowrap text-xs">{row.hostellerDayscholar ?? ""}</span>
        ),
        sortValue: (row) => row.hostellerDayscholar ?? "",
      },
      {
        id: "mobileNo",
        header: "Student Mobile No.",
        cell: (row) => (
          <span className="whitespace-nowrap text-xs tabular-nums">{row.mobileNo ?? ""}</span>
        ),
      },
      {
        id: "altMobileNo",
        header: "Alternate Mobile No.",
        cell: (row) => (
          <span className="whitespace-nowrap text-xs tabular-nums">{row.altMobileNo ?? ""}</span>
        ),
      },
      {
        id: "officialEmail",
        header: "Official Email Id",
        cell: (row) => (
          <span className="whitespace-nowrap text-xs">{row.officialEmail ?? ""}</span>
        ),
      },
      {
        id: "personalEmail",
        header: "Personal Email Id",
        cell: (row) => (
          <span className="whitespace-nowrap text-xs">{row.personalEmail ?? ""}</span>
        ),
      },
      {
        id: "address",
        header: "Address",
        cell: (row) => (
          <span className="block max-w-64 truncate text-xs" title={row.address ?? ""}>
            {row.address ?? ""}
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
              size="icon"
              className="h-8 w-8 text-amber-600 hover:bg-amber-50 hover:text-amber-700"
              onClick={() => setViewingStudent(row)}
              aria-label={`View profile for ${row.name}`}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#7367f0] hover:bg-[#7367f0]/10"
              onClick={() => setEditingStudent(row)}
              aria-label={`Edit ${row.name}`}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-sky-600 hover:bg-sky-50"
              onClick={() => setStatusStudent(row)}
              aria-label={`Change placement status for ${row.name}`}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </Button>
            {canDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() =>
                  setRemoveTarget({
                    ids: [row.id],
                    label: `${row.name} (${row.registerNo})`,
                  })
                }
                aria-label={`Remove ${row.name}`}
                title="Remove student"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        ),
      },
    ],
    [canDelete, allFilteredSelected, indexedRows, selectedIdSet]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Data"
        description={`Complete student master directory, academic details, and placement statuses for Batch ${batchYear}.`}
        actions={
          <>
            <ExportButton
              sheet="master-data"
              label="Export Master Data"
              params={{
                section: section !== "ALL" ? section : undefined,
                status: statusFilter !== "ALL" ? statusFilter : undefined,
                search: search.trim() || undefined,
              }}
              className="rounded-xl"
            />
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add Student
            </Button>
          </>
        }
      />

      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Students"
            value={counts.total}
            subtitle={`Batch ${batchYear} master records`}
            icon={Users}
            tone="blue"
          />
          <StatCard
            title="Placed"
            value={counts.placed}
            subtitle="Students with offers"
            icon={CheckCircle2}
            tone="green"
          />
          <StatCard
            title="Non-Placed"
            value={counts.nonPlaced}
            subtitle="Active / eligible"
            icon={Clock}
            tone="violet"
          />
          <StatCard
            title="Not Interested"
            value={counts.notInterested}
            subtitle="Higher studies / other paths"
            icon={UserX}
            tone="orange"
          />
        </div>
      </div>

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-2 pb-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Student Master Directory ({filtered.length})
            </CardTitle>
            <CardDescription>
              Click any student to inspect their complete profile, academics, offers, and recruitment history.
            </CardDescription>
          </div>
          {canDelete && selectedStudentIds.length > 0 && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={() =>
                setRemoveTarget({
                  ids: selectedStudentIds,
                  label: `${selectedStudentIds.length} selected student(s)`,
                })
              }
              className="rounded-xl"
            >
              <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Remove Selected ({selectedStudentIds.length})
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={indexedRows}
            columns={columns}
            getRowKey={(row) => row.id}
            searchPlaceholder="Search name, register no, roll no, email, mobile..."
            searchValue={search}
            onSearchChange={setSearch}
            filterSlot={
              <div className="flex flex-wrap items-center gap-2">
                <SectionTabs value={section} onValueChange={setSection} />
                <Select
                  value={statusFilter}
                  onValueChange={(val) =>
                    setStatusFilter((val ?? "ALL") as PlacementStatus | "ALL")
                  }
                >
                  <SelectTrigger className="w-44">
                    <SelectValue>
                      {statusFilter === "ALL"
                        ? "All Statuses"
                        : STATUS_META[statusFilter].label}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    {SELECTABLE_PLACEMENT_STATUSES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
            emptyTitle="No student records found"
            emptyDescription="Import an Excel workbook or add a student to populate Master Data."
          />
        </CardContent>
      </Card>

      {viewingStudent && (
        <StudentProfileDrawer
          student={viewingStudent}
          canDelete={canDelete}
          onOpenChange={(open) => {
            if (!open) setViewingStudent(null);
          }}
          onEdit={(student) => {
            setViewingStudent(null);
            setEditingStudent(student);
          }}
          onChangeStatus={(student) => {
            setViewingStudent(null);
            setStatusStudent(student);
          }}
        />
      )}

      {createOpen && (
        <StudentFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          defaultStatus="non_placed"
        />
      )}

      {editingStudent && (
        <StudentFormDialog
          open={Boolean(editingStudent)}
          onOpenChange={(open) => {
            if (!open) setEditingStudent(null);
          }}
          student={editingStudent}
          defaultStatus={editingStudent.status}
        />
      )}

      {statusStudent && (
        <StatusChangeDialog
          onOpenChange={(open) => {
            if (!open) setStatusStudent(null);
          }}
          student={statusStudent}
        />
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove Student"
        description={`Are you sure you want to permanently remove ${removeTarget?.label ?? "this student"} from Master Data? This action cannot be undone.`}
        confirmLabel="Remove"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleConfirmRemove}
      />
    </div>
  );
}
