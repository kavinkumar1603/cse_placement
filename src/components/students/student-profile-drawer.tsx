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
          ? "col-span-2 border-b border-border/50 py-2 last:border-b-0"
          : "border-b border-border/50 py-2"
      }
    >
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground">{label}</p>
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
  const [activeTab, setActiveTab] = useState<"overview" | "history">("overview");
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
        <DialogContent className="max-h-[90vh] w-[96vw] overflow-hidden rounded-3xl border border-border bg-[#F6F5F0] p-0 shadow-2xl sm:max-w-4xl lg:max-w-5xl">
          <div className="grid max-h-[90vh] grid-cols-1 lg:grid-cols-12">
            {/* Left Light Identity & Quick-Stats Rail */}
            <aside className="flex flex-col justify-between gap-5 border-b border-border bg-white p-6 text-foreground lg:col-span-4 lg:overflow-y-auto lg:border-r lg:border-b-0">
              <div className="space-y-5">
                <DialogHeader className="space-y-0 text-left">
                  <div className="flex items-start gap-3.5 pr-6 lg:pr-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0D9488] to-emerald-600 text-base font-bold text-white shadow-sm shadow-teal-500/20">
                      {(student?.name ?? "S")
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <DialogTitle className="text-base font-bold leading-snug tracking-tight text-foreground">
                        {student?.name ?? "Student Profile"}
                      </DialogTitle>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {student && <StatusBadge status={student.status} />}
                        {student && (
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200/80">
                            Sec {student.section}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogDescription className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {student ? (
                      <>
                        <span className="rounded-md bg-[#F6F5F0] px-2 py-0.5 font-mono text-[11px] font-medium text-foreground ring-1 ring-border">
                          {student.registerNo}
                        </span>
                        {student.rollNo && (
                          <span className="rounded-md bg-[#F6F5F0] px-2 py-0.5 font-mono text-[11px] font-medium text-foreground ring-1 ring-border">
                            {student.rollNo}
                          </span>
                        )}
                      </>
                    ) : (
                      "Student details"
                    )}
                  </DialogDescription>
                </DialogHeader>

                {/* 2x2 Academic Snapshot inside Rail */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl border border-border/80 bg-[#F8F7F3] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      CGPA
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#0D9488] tabular-nums">
                      {detail?.cgpa != null ? detail.cgpa.toFixed(2) : "—"}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border/80 bg-[#F8F7F3] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Arrears
                    </p>
                    <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                      {detail?.standingArrears ?? 0}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border/80 bg-[#F8F7F3] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      10th %
                    </p>
                    <p className="mt-1 text-base font-bold text-foreground tabular-nums">
                      {detail?.tenthPercent != null ? `${detail.tenthPercent}%` : "—"}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border/80 bg-[#F8F7F3] p-3">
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
                </div>

                {/* Placement Offer Summary Pill in Rail */}
                {detail && detail.offers.length > 0 && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      <span>Placed Offers ({detail.offers.length})</span>
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {detail.offers.map((offer) => {
                        const pkgDisplay =
                          offer.packageRaw ??
                          (offer.packageAmount !== null
                            ? `${offer.packageAmount} ${offer.packageUnit}`
                            : "—");
                        return (
                          <div
                            key={offer.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate font-semibold text-foreground">
                              {offer.companyName}
                            </span>
                            <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 font-bold text-emerald-700 ring-1 ring-emerald-200">
                              {pkgDisplay}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Rail Footer Actions */}
              {student && (
                <div className="flex flex-col gap-2 border-t border-border pt-4">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onEdit(student)}
                      className="h-9 rounded-xl border-border bg-white text-xs font-semibold text-foreground hover:bg-[#F6F5F0]"
                    >
                      <Pencil className="mr-1.5 h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                      Edit Profile
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onChangeStatus(student)}
                      className="h-9 rounded-xl border-border bg-white text-xs font-semibold text-foreground hover:bg-[#F6F5F0]"
                    >
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                      Status
                    </Button>
                  </div>
                  {canDelete && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="h-8 w-full rounded-xl border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-600 hover:bg-rose-100 hover:text-rose-700"
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Delete Student
                    </Button>
                  )}
                </div>
              )}
            </aside>

            {/* Right Tabbed Detail Workspace */}
            <div className="flex max-h-[90vh] flex-col overflow-hidden lg:col-span-8">
              <div className="flex items-center justify-between border-b border-border bg-white px-6 py-3.5 pr-12">
                <div className="inline-flex rounded-xl bg-[#F0EEE8] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab("overview")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${activeTab === "overview"
                      ? "bg-white text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    Profile &amp; Academics
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${activeTab === "history"
                      ? "bg-white text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    Recruitment &amp; History ({recruitmentHistory?.totalCompaniesAttended ?? 0})
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {loading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <Skeleton key={idx} className="h-10 w-full rounded-xl bg-white" />
                    ))}
                  </div>
                ) : activeTab === "overview" ? (
                  <div className="space-y-5">
                    <section className="rounded-2xl border border-border bg-white p-5 shadow-2xs">
                      <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-800">
                        <span className="h-2 w-2 rounded-full bg-teal-500" aria-hidden="true" />
                        Personal &amp; Contact
                      </h3>
                      <div className="grid grid-cols-2 gap-x-5">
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
                  <InfoTile
                    label="Aspirations"
                    value={detail?.aspirations ?? student?.aspirations}
                  />
                  <InfoTile
                    label="Remarks"
                    value={detail?.remarks ?? student?.remarks}
                  />
                </div>
              </section>

                    <section className="rounded-2xl border border-border bg-white p-5 shadow-2xs">
                      <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-800">
                        <span className="h-2 w-2 rounded-full bg-teal-500" aria-hidden="true" />
                        Academic Profile
                      </h3>
                      <div className="grid grid-cols-2 gap-x-5">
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

                    <section className="rounded-2xl border border-border bg-white p-5 shadow-2xs">
                      <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-800">
                        <span className="h-2 w-2 rounded-full bg-teal-500" aria-hidden="true" />
                        Domains &amp; Technical Skills
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Assigned Domains ({detail?.domains.length ?? 0})
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {detail && detail.domains.length > 0 ? (
                              detail.domains.map((dom) => (
                                <Badge
                                  key={dom}
                                  variant="secondary"
                                  className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-teal-200/70"
                                >
                                  {dom}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Skills ({detail?.skills.length ?? 0})
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {detail && detail.skills.length > 0 ? (
                              detail.skills.map((skill) => (
                                <Badge
                                  key={skill}
                                  variant="outline"
                                  className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                                >
                                  {skill}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <section className="space-y-3 rounded-2xl border border-border bg-white p-5 shadow-2xs">
                      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-800">
                        <span className="h-2 w-2 rounded-full bg-teal-500" aria-hidden="true" />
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
            </div>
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
