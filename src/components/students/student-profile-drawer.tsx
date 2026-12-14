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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

function InfoTile({
  label,
  value,
  fullWidth = false,
}: {
  label: string;
  value: string | number | null | undefined;
  fullWidth?: boolean;
}) {
  return (
    <div
      className={
        fullWidth
          ? "col-span-2 rounded-xl bg-white px-3 py-2.5 ring-1 ring-border/60"
          : "rounded-xl bg-white px-3 py-2.5 ring-1 ring-border/60"
      }
    >
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 break-words text-xs font-semibold text-foreground">
        {value !== null && value !== undefined && value !== "" ? value : "—"}
      </p>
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
      <Dialog open={Boolean(student)} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] w-[95vw] overflow-y-auto rounded-3xl border border-border/80 bg-[#f8f9fc] p-0 shadow-2xl sm:max-w-3xl">
          {/* Hero Header */}
          <div className="sticky top-0 z-10 border-b border-border/80 bg-white/95 px-6 pb-5 pt-6 backdrop-blur-xs">
            <DialogHeader className="space-y-0 text-left">
              <div className="flex items-start gap-3.5 pr-8">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7367f0] to-[#5b4ee6] text-base font-bold text-white shadow-sm shadow-[#7367f0]/25">
                  {(student?.name ?? "S")
                    .split(" ")
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="truncate text-lg font-bold tracking-tight text-foreground">
                      {student?.name ?? "Student Profile"}
                    </DialogTitle>
                    {student && <StatusBadge status={student.status} />}
                  </div>
                  <DialogDescription className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    {student ? (
                      <>
                        <span className="rounded-md bg-[#f8f9fc] px-2 py-0.5 font-mono font-medium text-foreground ring-1 ring-border/70">
                          {student.registerNo}
                        </span>
                        {student.rollNo && (
                          <span className="rounded-md bg-[#f8f9fc] px-2 py-0.5 font-mono font-medium text-foreground ring-1 ring-border/70">
                            {student.rollNo}
                          </span>
                        )}
                        <span className="rounded-md bg-[#7367f0]/10 px-2 py-0.5 font-semibold text-[#5e50ee]">
                          Section {student.section}
                        </span>
                      </>
                    ) : (
                      "Student details"
                    )}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {student && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(student)}
                  className="rounded-xl border-border/80 bg-white text-xs font-semibold hover:bg-[#f8f9fc]"
                >
                  <Pencil className="mr-1.5 h-3.5 w-3.5 text-[#7367f0]" aria-hidden="true" />
                  Edit Profile
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onChangeStatus(student)}
                  className="rounded-xl border-border/80 bg-white text-xs font-semibold hover:bg-[#f8f9fc]"
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  Change Status
                </Button>
                {canDelete && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="rounded-xl border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-600 hover:bg-rose-100 hover:text-rose-700"
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="p-6">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full rounded-xl bg-white" />
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Quick Academic Snapshot */}
              <div className="grid grid-cols-4 gap-2.5">
                <div className="rounded-2xl border border-border/80 bg-white p-3 text-center shadow-2xs">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    CGPA
                  </p>
                  <p className="mt-1 text-base font-bold text-[#7367f0] tabular-nums">
                    {detail?.cgpa != null ? detail.cgpa.toFixed(2) : "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/80 bg-white p-3 text-center shadow-2xs">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    10th %
                  </p>
                  <p className="mt-1 text-base font-bold text-foreground tabular-nums">
                    {detail?.tenthPercent != null ? `${detail.tenthPercent}%` : "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/80 bg-white p-3 text-center shadow-2xs">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    12th / Dip
                  </p>
                  <p className="mt-1 text-base font-bold text-foreground tabular-nums">
                    {detail?.twelfthPercent != null
                      ? `${detail.twelfthPercent}%`
                      : detail?.diplomaPercent != null
                        ? `${detail.diplomaPercent}%`
                        : "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/80 bg-white p-3 text-center shadow-2xs">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Arrears
                  </p>
                  <p className="mt-1 text-base font-bold text-foreground tabular-nums">
                    {detail?.standingArrears ?? 0}
                  </p>
                </div>
              </div>

              {detail && detail.offers.length > 0 && (
                <section className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-2xs">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      Final Placement &amp; Offers ({detail.offers.length})
                    </h3>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Placed
                    </span>
                  </div>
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
                          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-xs">
                              <Award className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-foreground">
                                {offer.companyName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {offer.roleTitle ?? "Placement Offer"}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className="rounded-lg border-emerald-300 bg-white px-2.5 py-1 text-xs font-bold text-emerald-700"
                          >
                            {pkgDisplay}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-border/80 bg-white p-4 shadow-2xs">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Personal &amp; Contact
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <InfoTile label="Category" value={detail?.category ?? student?.category} />
                  <InfoTile label="DOB" value={detail?.dob ?? student?.dob} />
                  <InfoTile label="Gender" value={detail?.gender ?? student?.gender} />
                  <InfoTile
                    label="Hosteller / Dayscholar"
                    value={detail?.hostellerDayscholar ?? student?.hostellerDayscholar}
                  />
                  <InfoTile label="Mobile" value={detail?.mobileNo ?? student?.mobileNo} />
                  <InfoTile label="Alt Mobile" value={detail?.altMobileNo ?? student?.altMobileNo} />
                  <InfoTile
                    label="Official Email"
                    value={detail?.officialEmail ?? student?.officialEmail}
                    fullWidth
                  />
                  <InfoTile
                    label="Personal Email"
                    value={detail?.personalEmail ?? student?.personalEmail}
                    fullWidth
                  />
                  <InfoTile label="Address" value={detail?.address ?? student?.address} fullWidth />
                  {(detail?.aspirations ?? student?.aspirations) && (
                    <InfoTile
                      label="Aspirations"
                      value={detail?.aspirations ?? student?.aspirations}
                      fullWidth
                    />
                  )}
                  {(detail?.remarks ?? student?.remarks) && (
                    <InfoTile
                      label="Remarks"
                      value={detail?.remarks ?? student?.remarks}
                      fullWidth
                    />
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-border/80 bg-white p-4 shadow-2xs">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Academic Profile
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <InfoTile
                    label="10th %"
                    value={
                      detail?.tenthPercent != null
                        ? `${detail.tenthPercent}% (${detail.tenthBoard ?? "—"})`
                        : "—"
                    }
                  />
                  <InfoTile
                    label="12th %"
                    value={
                      detail?.twelfthPercent != null
                        ? `${detail.twelfthPercent}% (${detail.twelfthBoard ?? "—"})`
                        : "—"
                    }
                  />
                  <InfoTile
                    label="Diploma %"
                    value={detail?.diplomaPercent != null ? `${detail.diplomaPercent}%` : "—"}
                  />
                  <InfoTile
                    label="Latest CGPA"
                    value={
                      detail?.cgpa != null
                        ? `${detail.cgpa}${detail.cgpaSemester ? ` (Sem ${detail.cgpaSemester})` : ""}`
                        : "—"
                    }
                  />
                  <InfoTile label="Arrear Status" value={detail?.arrearStatus} />
                  <InfoTile
                    label="Standing / History"
                    value={`${detail?.standingArrears ?? 0} standing • ${detail?.historyOfArrear ?? 0} history`}
                  />
                </div>
              </section>

              <section className="rounded-2xl border border-border/80 bg-white p-4 shadow-2xs space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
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
                            className="rounded-xl border border-border/80 bg-[#f8f9fc]/60 p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold text-foreground">
                                  {p.companyName}
                                </div>
                                <div className="text-muted-foreground">
                                  {p.jobRole} • {p.packageDisplay} • {p.roundsAttended}{" "}
                                  {p.roundsAttended === 1 ? "round" : "rounds"}
                                </div>
                                {p.eliminatedRoundName ? (
                                  <div className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                    <span>Eliminated at: {p.eliminatedRoundName}</span>
                                    {p.eliminatedAt && (
                                      <span className="font-normal text-rose-600">
                                        ({format(new Date(p.eliminatedAt), "dd MMM yyyy")})
                                      </span>
                                    )}
                                  </div>
                                ) : p.currentRoundName ? (
                                  <div className="mt-0.5 text-muted-foreground">
                                    Current Round: {p.currentRoundName}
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

                            {p.roundHistory.length > 0 && !isExpanded && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {p.roundHistory.map((rh) => (
                                  <span
                                    key={rh.id}
                                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] ring-1 ring-border/70"
                                  >
                                    <span className="font-medium text-foreground">
                                      R{rh.roundOrder}: {rh.roundName}
                                    </span>
                                    <span className="text-muted-foreground">
                                      • {ROUND_RESULT_META[rh.result].label}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            )}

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

              <section className="rounded-2xl border border-border/80 bg-white p-4 shadow-2xs space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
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
          </div>
        </DialogContent>
      </Dialog>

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
