"use client";

import { useEffect, useState, useTransition } from "react";
import { format } from "date-fns";
import {
  ArrowRight,
  Award,
  ChevronDown,
  ChevronUp,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteStudentAction,
  getStudentFullProfileAction,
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
import { ROUND_RESULT_META, STATUS_META, type PlacementStatus } from "@/constants";
import type { StudentRecruitmentHistorySummary } from "@/services/recruitment.service";
import type { StudentDetail, StudentListItem } from "@/services/student.service";

interface StudentProfileDrawerProps {
  student: StudentListItem | null;
  canDelete: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (student: StudentListItem) => void;
  onChangeStatus: (student: StudentListItem) => void;
}

const profileCache = new Map<
  string,
  { detail: StudentDetail | null; recruitmentHistory: StudentRecruitmentHistorySummary | null; fetchedAt: number }
>();
const PROFILE_CACHE_TTL_MS = 30_000;

export function invalidateStudentProfileCache(studentId?: string) {
  if (studentId) {
    profileCache.delete(studentId);
    return;
  }
  profileCache.clear();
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
  const [fetched, setFetched] = useState<{
    studentId: string;
    detail: StudentDetail | null;
    recruitmentHistory: StudentRecruitmentHistorySummary | null;
  } | null>(() => {
    if (!student) return null;
    const cached = profileCache.get(student.id);
    if (cached && Date.now() - cached.fetchedAt < PROFILE_CACHE_TTL_MS) {
      return {
        studentId: student.id,
        detail: cached.detail,
        recruitmentHistory: cached.recruitmentHistory,
      };
    }
    return null;
  });
  const [expandedState, setExpandedState] = useState<{
    studentId: string;
    appId: string | null;
  } | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();

  useEffect(() => {
    if (!student) {
      return;
    }
    let active = true;
    const load = async () => {
      const cached = profileCache.get(student.id);
      if (cached && Date.now() - cached.fetchedAt < PROFILE_CACHE_TTL_MS) {
        await Promise.resolve();
        if (active) {
          setFetched({
            studentId: student.id,
            detail: cached.detail,
            recruitmentHistory: cached.recruitmentHistory,
          });
        }
        return;
      }
      const result = await getStudentFullProfileAction(student.id);
      if (active) {
        const nextDetail = result.data?.detail ?? null;
        const nextHistory = result.data?.recruitmentHistory ?? null;
        if (profileCache.size >= 100) {
          profileCache.clear();
        }
        profileCache.set(student.id, {
          detail: nextDetail,
          recruitmentHistory: nextHistory,
          fetchedAt: Date.now(),
        });
        setFetched({
          studentId: student.id,
          detail: nextDetail,
          recruitmentHistory: nextHistory,
        });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [student]);

  const loading = Boolean(student && fetched?.studentId !== student.id);
  const detail = student && fetched?.studentId === student.id ? fetched.detail : null;
  const recruitmentHistory =
    student && fetched?.studentId === student.id ? fetched.recruitmentHistory : null;
  const expandedAppId =
    student && expandedState?.studentId === student.id ? expandedState.appId : null;
  const setExpandedAppId = (appId: string | null) => {
    if (!student) return;
    setExpandedState({ studentId: student.id, appId });
  };

  const handleDelete = () => {
    if (!student) return;
    startDelete(async () => {
      const result = await deleteStudentAction(student.id);
      if (!result.success) {
        toast.error(result.error ?? "Unable to delete student.");
        return;
      }
      profileCache.delete(student.id);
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
              {detail && detail.offers.length > 0 && (
                <>
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Final Placement &amp; Offers ({detail.offers.length})
                    </h3>
                    <div className="space-y-2">
                      {detail.offers.map((offer) => {
                        const pkgDisplay =
                          offer.packageRaw ??
                          (offer.packageAmount !== null
                            ? `${offer.packageAmount} ${offer.packageUnit}`
                            : "—");
                        return (
                          <div
                            key={offer.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-white">
                                <Award className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-foreground">
                                  {offer.companyName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {offer.roleTitle ?? "Placement Offer"}
                                </p>
                              </div>
                            </div>
                            <Badge
                              variant="outline"
                              className="border-emerald-300 bg-white font-semibold text-emerald-700"
                            >
                              {pkgDisplay}
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <Separator />
                </>
              )}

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
                {(detail?.aspirations ?? student?.aspirations) && (
                  <DetailRow
                    label="Aspirations"
                    value={detail?.aspirations ?? student?.aspirations}
                  />
                )}
                {(detail?.remarks ?? student?.remarks) && (
                  <DetailRow label="Remarks" value={detail?.remarks ?? student?.remarks} />
                )}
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

              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Company Participation History
                </h3>
                {!recruitmentHistory || recruitmentHistory.totalCompaniesAttended === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No company recruitment drives attended yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-5 gap-2 rounded-xl bg-muted/40 p-2.5 text-center">
                      <div>
                        <div className="text-sm font-bold tabular-nums">
                          {recruitmentHistory.totalCompaniesAttended}
                        </div>
                        <div className="text-[10px] text-muted-foreground">Companies</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-sky-600 tabular-nums">
                          {recruitmentHistory.inProgressCount}
                        </div>
                        <div className="text-[10px] text-muted-foreground">In Progress</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-rose-600 tabular-nums">
                          {recruitmentHistory.eliminatedCount}
                        </div>
                        <div className="text-[10px] text-muted-foreground">Eliminated</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-emerald-600 tabular-nums">
                          {recruitmentHistory.finalSelectionsCount}
                        </div>
                        <div className="text-[10px] text-muted-foreground">Selected</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold tabular-nums">
                          {recruitmentHistory.totalRoundsAttended}
                        </div>
                        <div className="text-[10px] text-muted-foreground">Rounds</div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {recruitmentHistory.participations.map((p) => {
                        const isExpanded = expandedAppId === p.applicationId;
                        const resultMeta = ROUND_RESULT_META[p.finalResult];
                        return (
                          <div
                            key={p.applicationId}
                            className="rounded-xl border bg-white p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-sm font-semibold">{p.companyName}</div>
                                <div className="text-muted-foreground">
                                  {p.jobRole} • {p.packageDisplay} • {p.roundsAttended}{" "}
                                  {p.roundsAttended === 1 ? "round" : "rounds"}
                                </div>
                                {p.eliminatedRoundName ? (
                                  <div className="mt-0.5 font-medium text-rose-600">
                                    Eliminated at: {p.eliminatedRoundName}
                                  </div>
                                ) : p.currentRoundName ? (
                                  <div className="mt-0.5 text-muted-foreground">
                                    Round: {p.currentRoundName}
                                  </div>
                                ) : null}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className={resultMeta.badgeClassName}>
                                  {resultMeta.label}
                                </Badge>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() =>
                                    setExpandedAppId(isExpanded ? null : p.applicationId)
                                  }
                                  title="Toggle detailed recruitment history"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </Button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="mt-3 space-y-2 border-t pt-2.5">
                                <div className="grid grid-cols-2 gap-1 text-[11px] text-muted-foreground">
                                  <span>Drive: {p.driveTitle}</span>
                                  <span>
                                    Added: {format(new Date(p.addedAt), "dd MMM yyyy")}
                                  </span>
                                  <span>
                                    Updated: {format(new Date(p.updatedAt), "dd MMM yyyy, HH:mm")}
                                  </span>
                                  {p.selectedAt && (
                                    <span className="font-semibold text-emerald-600">
                                      Selected: {format(new Date(p.selectedAt), "dd MMM yyyy")}
                                    </span>
                                  )}
                                </div>
                                {p.remarks && (
                                  <div className="rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px]">
                                    <strong>Remarks:</strong> {p.remarks}
                                  </div>
                                )}
                                <div className="space-y-1">
                                  {p.roundHistory.map((rh) => (
                                    <div
                                      key={rh.id}
                                      className="flex items-center justify-between rounded-lg bg-[#f8f9fc] px-2.5 py-1.5"
                                    >
                                      <span>
                                        Round {rh.roundOrder}: {rh.roundName}
                                      </span>
                                      <Badge
                                        variant="outline"
                                        className={ROUND_RESULT_META[rh.result].badgeClassName}
                                      >
                                        {ROUND_RESULT_META[rh.result].label}
                                      </Badge>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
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
