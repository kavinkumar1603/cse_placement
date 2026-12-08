"use client";

import { useEffect, useState, useTransition } from "react";
import { format } from "date-fns";
import { ArrowRight, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteStudentAction,
  getStudentDetailAction,
} from "@/app/(dashboard)/non-placed/actions";
import { ConfirmDialog } from "@/components/layout/confirm-dialog";
import { StatusBadge } from "@/components/placement/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { STATUS_META, type PlacementStatus } from "@/constants";
import type { StudentDetail, StudentListItem } from "@/services/student.service";

interface StudentProfileDrawerProps {
  student: StudentListItem | null;
  canDelete: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (student: StudentListItem) => void;
  onChangeStatus: (student: StudentListItem) => void;
}

function DetailRow({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value ?? "—"}</span>
    </div>
  );
}

export function StudentProfileDrawer({
  student,
  canDelete,
  onOpenChange,
  onEdit,
  onChangeStatus,
}: StudentProfileDrawerProps) {
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();

  useEffect(() => {
    if (!student) {
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      const result = await getStudentDetailAction(student.id);
      if (active) {
        setDetail(result.data ?? null);
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [student]);

  const handleDelete = () => {
    if (!student) return;
    startDelete(async () => {
      const result = await deleteStudentAction(student.id);
      if (!result.success) {
        toast.error(result.error ?? "Unable to delete student.");
        return;
      }
      toast.success("Student deleted.");
      setConfirmDeleteOpen(false);
      onOpenChange(false);
    });
  };

  return (
    <>
      <Sheet open={Boolean(student)} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader>
            <div className="flex items-center gap-2">
              <SheetTitle>{student?.name ?? "Student Profile"}</SheetTitle>
              {student && <StatusBadge status={student.status} />}
            </div>
            <SheetDescription>
              {student
                ? `Register No: ${student.registerNo} • Roll No: ${student.rollNo ?? "—"} • Section ${student.section}`
                : "Student details"}
            </SheetDescription>
          </SheetHeader>

          {student && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEdit(student)}
              >
                <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Edit Profile
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onChangeStatus(student)}
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Change Status
              </Button>
              {canDelete && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              )}
            </div>
          )}

          <Separator className="my-4" />

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-8 w-full" />
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              <section className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Personal & Contact
                </h3>
                <DetailRow label="Category" value={detail?.category ?? student?.category} />
                <DetailRow label="DOB" value={detail?.dob ?? student?.dob} />
                <DetailRow label="Gender" value={detail?.gender ?? student?.gender} />
                <DetailRow
                  label="Hosteller / Dayscholar"
                  value={detail?.hostellerDayscholar ?? student?.hostellerDayscholar}
                />
                <DetailRow label="Mobile" value={detail?.mobileNo ?? student?.mobileNo} />
                <DetailRow label="Alt Mobile" value={detail?.altMobileNo ?? student?.altMobileNo} />
                <DetailRow
                  label="Official Email"
                  value={detail?.officialEmail ?? student?.officialEmail}
                />
                <DetailRow
                  label="Personal Email"
                  value={detail?.personalEmail ?? student?.personalEmail}
                />
                <DetailRow label="Address" value={detail?.address ?? student?.address} />
              </section>

              <Separator />

              <section className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Academic Profile
                </h3>
                <DetailRow
                  label="10th %"
                  value={
                    detail?.tenthPercent != null
                      ? `${detail.tenthPercent}% (${detail.tenthBoard ?? "—"})`
                      : "—"
                  }
                />
                <DetailRow
                  label="12th %"
                  value={
                    detail?.twelfthPercent != null
                      ? `${detail.twelfthPercent}% (${detail.twelfthBoard ?? "—"})`
                      : "—"
                  }
                />
                <DetailRow
                  label="Diploma %"
                  value={detail?.diplomaPercent != null ? `${detail.diplomaPercent}%` : "—"}
                />
                <DetailRow
                  label="Latest CGPA"
                  value={
                    detail?.cgpa != null
                      ? `${detail.cgpa}${detail.cgpaSemester ? ` (Sem ${detail.cgpaSemester})` : ""}`
                      : "—"
                  }
                />
                <DetailRow label="Arrear Status" value={detail?.arrearStatus} />
                <DetailRow label="Standing Arrears" value={detail?.standingArrears ?? 0} />
                <DetailRow label="History of Arrear" value={detail?.historyOfArrear ?? 0} />
              </section>

              <Separator />

              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Status History
                </h3>
                {!detail || detail.statusHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No status changes recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.statusHistory.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border bg-muted/30 px-3 py-2 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-medium">
                            {item.previousStatus ? (
                              <>
                                <Badge variant="outline">
                                  {STATUS_META[item.previousStatus as PlacementStatus]?.label ??
                                    item.previousStatus}
                                </Badge>
                                <ArrowRight className="h-3 w-3 text-muted-foreground" />
                              </>
                            ) : null}
                            <StatusBadge status={item.newStatus} />
                          </div>
                          <span className="text-muted-foreground">
                            {format(new Date(item.changedAt), "dd MMM yyyy, HH:mm")}
                          </span>
                        </div>
                        {item.reason && (
                          <p className="text-muted-foreground">{item.reason}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete Student"
        description={`Are you sure you want to permanently delete ${student?.name} (${student?.registerNo})? This action cannot be undone.`}
        confirmLabel="Delete Student"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
