"use client";

import { useDeferredValue, useEffect, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  addRoundAction,
  addStudentsToDriveAction,
  deleteRoundAction,
  findEligibleStudentsForDriveAction,
  removeStudentsFromDriveAction,
  reorderRoundsAction,
  undoRoundResultsAction,
  updateRoundAction,
  updateRoundResultsAction,
} from "@/app/(dashboard)/recruitment/actions";
import type { RoundResultSnapshot } from "@/lib/validations/recruitment";
import { ConfirmDialog } from "@/components/layout/confirm-dialog";
import { StatusBadge } from "@/components/placement/status-badge";
import { invalidateStudentProfileCache } from "@/components/students/student-profile-drawer";

const DriveFormDialog = dynamic(
  () => import("@/components/recruitment/drive-form-dialog").then((m) => m.DriveFormDialog),
  { ssr: false }
);
const ImportDriveStudentsDialog = dynamic(
  () =>
    import("@/components/recruitment/import-drive-students-dialog").then(
      (m) => m.ImportDriveStudentsDialog
    ),
  { ssr: false }
);
import { PaginationBar } from "@/components/tables/pagination-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ROUND_RESULTS,
  ROUND_RESULT_META,
  SECTIONS,
  SELECTABLE_PLACEMENT_STATUSES,
  type DomainMatchMode,
  type PlacementStatus,
  type RoundResult,
  type Section,
} from "@/constants";
import type { DomainItem, StudentDomainRow } from "@/services/domain.service";
import type { DriveReportPreviewData } from "@/services/drive-export.service";
import type {
  DriveApplicationRow,
  RecruitmentDriveDetail,
  RecruitmentRoundItem,
} from "@/services/recruitment.service";

interface DriveDetailViewProps {
  drive: RecruitmentDriveDetail;
  domains: DomainItem[];
  companies: Array<{ id: string; name: string }>;
  initialMatchingStudents?: StudentDomainRow[];
}

const DRIVE_PAGE_SIZE = 20;

export function DriveDetailView({
  drive,
  domains,
  companies,
  initialMatchingStudents,
}: DriveDetailViewProps) {
  const router = useRouter();
  const [editDriveOpen, setEditDriveOpen] = useState(false);
  const [importExcelOpen, setImportExcelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("applicants");
  const [applicantsPage, setApplicantsPage] = useState(1);
  const [applicantsPageSize, setApplicantsPageSize] = useState(DRIVE_PAGE_SIZE);
  const [eligiblePage, setEligiblePage] = useState(1);
  const [eligiblePageSize, setEligiblePageSize] = useState(DRIVE_PAGE_SIZE);

  // Tab 1: Applicants & Round Results
  const [selectedAppIds, setSelectedAppIds] = useState<string[]>([]);
  const [targetRoundId, setTargetRoundId] = useState<string>(drive.rounds[0]?.id ?? "");
  const [targetResult, setTargetResult] = useState<RoundResult>("SHORTLISTED");
  const [resultRemarks, setResultRemarks] = useState("");
  const [advanceToNext, setAdvanceToNext] = useState(true);
  const [eliminateUnselected, setEliminateUnselected] = useState(true);
  const [undoState, setUndoState] = useState<{
    snapshots: RoundResultSnapshot[];
    previousRoundId: string;
  } | null>(null);
  const [isUpdatingResults, startUpdateResults] = useTransition();
  const [isUndoing, startUndo] = useTransition();
  const [journeyApp, setJourneyApp] = useState<DriveApplicationRow | null>(null);
  const [showPending, setShowPending] = useState(true);
  const [removeTargetApps, setRemoveTargetApps] = useState<{
    ids: string[];
    label: string;
  } | null>(null);
  const [isRemovingApps, startRemoveApps] = useTransition();

  const handleConfirmRemoveApps = () => {
    if (!removeTargetApps || removeTargetApps.ids.length === 0) return;
    const idsToRemove = removeTargetApps.ids;
    startRemoveApps(async () => {
      const res = await removeStudentsFromDriveAction({
        driveId: drive.id,
        applicationIds: idsToRemove,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to remove student(s) from drive.");
        return;
      }
      toast.success(`Removed ${res.data?.removedCount ?? idsToRemove.length} student(s) from drive.`);
      setSelectedAppIds((prev) => prev.filter((id) => !idsToRemove.includes(id)));
      setRemoveTargetApps(null);
      router.refresh();
    });
  };

  // Tab 2: Eligible Students & Domain Matching
  const [filterDomainIds, setFilterDomainIds] = useState<string[]>(
    drive.requiredDomains.map((d) => d.id)
  );
  const [matchMode, setMatchMode] = useState<DomainMatchMode>(drive.domainMatchMode);
  const [filterSection, setFilterSection] = useState<Section | "ALL">("ALL");
  const [filterMinCgpa, setFilterMinCgpa] = useState(
    drive.minCgpa !== null ? String(drive.minCgpa) : ""
  );
  const [filterMaxArrears, setFilterMaxArrears] = useState(
    drive.maxArrears !== null ? String(drive.maxArrears) : ""
  );
  const [filterSkills, setFilterSkills] = useState("");
  const [filterStatuses, setFilterStatuses] = useState<PlacementStatus[]>([
    "non_placed",
  ]);
  const [batchStudents, setBatchStudents] = useState<StudentDomainRow[] | null>(
    initialMatchingStudents ?? null
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isSearchingStudents, startSearchStudents] = useTransition();
  const [isAddingStudents, startAddStudents] = useTransition();

  const deferredMinCgpa = useDeferredValue(filterMinCgpa);
  const deferredMaxArrears = useDeferredValue(filterMaxArrears);
  const deferredSkills = useDeferredValue(filterSkills);

  useEffect(() => {
    if (activeTab === "eligible" && batchStudents === null) {
      startSearchStudents(async () => {
        const res = await findEligibleStudentsForDriveAction({
          domainIds: [],
          matchMode: "ANY",
        });
        if (res.success && res.data) {
          setBatchStudents(res.data);
        } else if (res.error) {
          toast.error(res.error);
        }
      });
    }
  }, [activeTab, batchStudents]);

  const matchingStudents = useMemo(() => {
    if (!batchStudents) return [];
    const parsedCgpa = deferredMinCgpa.trim() ? Number(deferredMinCgpa) : null;
    const parsedArrears = deferredMaxArrears.trim()
      ? Number.parseInt(deferredMaxArrears, 10)
      : null;
    const requiredSkills = deferredSkills
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const statusSet = new Set(filterStatuses);

    return batchStudents.filter((st) => {
      if (filterSection !== "ALL" && st.section !== filterSection) return false;
      if (statusSet.size > 0) {
        const matchesStatus =
          statusSet.has(st.status) ||
          (statusSet.has("non_placed") && st.status === "interested");
        if (!matchesStatus) return false;
      }
      if (
        parsedCgpa !== null &&
        !Number.isNaN(parsedCgpa) &&
        (st.cgpa === null || st.cgpa < parsedCgpa)
      ) {
        return false;
      }
      if (
        parsedArrears !== null &&
        !Number.isNaN(parsedArrears) &&
        st.standingArrears > parsedArrears
      ) {
        return false;
      }
      if (filterDomainIds.length > 0) {
        const stDomIds = new Set(st.domains.map((d) => d.id));
        const matches =
          matchMode === "ALL"
            ? filterDomainIds.every((id) => stDomIds.has(id))
            : filterDomainIds.some((id) => stDomIds.has(id));
        if (!matches) return false;
      }
      if (requiredSkills.length > 0) {
        const lowerSkills = st.skills.map((s) => s.toLowerCase());
        const hasSkill = requiredSkills.some((req) =>
          lowerSkills.some((sk) => sk.includes(req))
        );
        if (!hasSkill) return false;
      }
      return true;
    });
  }, [
    batchStudents,
    filterSection,
    filterStatuses,
    deferredMinCgpa,
    deferredMaxArrears,
    filterDomainIds,
    matchMode,
    deferredSkills,
  ]);

  const selectedAppIdSet = useMemo(() => new Set(selectedAppIds), [selectedAppIds]);
  const selectedStudentIdSet = useMemo(() => new Set(selectedStudentIds), [selectedStudentIds]);
  const existingApplicantStudentIds = useMemo(
    () => new Set(drive.applications.map((a) => a.studentId)),
    [drive.applications]
  );

  const pendingCount = useMemo(
    () => drive.applications.filter((a) => a.currentResult === "PENDING").length,
    [drive.applications]
  );

  const activeApplications = useMemo(
    () =>
      drive.applications.filter((a) => {
        if (a.currentResult === "ELIMINATED" || a.currentResult === "WITHDRAWN") {
          return false;
        }
        if (!showPending && a.currentResult === "PENDING") {
          return false;
        }
        return true;
      }),
    [drive.applications, showPending]
  );

  const applicantsTotal = activeApplications.length;
  const applicantsTotalPages = Math.max(1, Math.ceil(applicantsTotal / applicantsPageSize));
  const currentApplicantsPage = Math.min(applicantsPage, applicantsTotalPages);
  const applicantsStartIdx = (currentApplicantsPage - 1) * applicantsPageSize;
  const paginatedApplications = useMemo(
    () =>
      activeApplications.slice(applicantsStartIdx, applicantsStartIdx + applicantsPageSize),
    [activeApplications, applicantsStartIdx, applicantsPageSize]
  );

  const eligibleTotal = matchingStudents.length;
  const eligibleTotalPages = Math.max(1, Math.ceil(eligibleTotal / eligiblePageSize));
  const currentEligiblePage = Math.min(eligiblePage, eligibleTotalPages);
  const eligibleStartIdx = (currentEligiblePage - 1) * eligiblePageSize;
  const paginatedMatchingStudents = useMemo(
    () => matchingStudents.slice(eligibleStartIdx, eligibleStartIdx + eligiblePageSize),
    [matchingStudents, eligibleStartIdx, eligiblePageSize]
  );

  // Tab 3: Rounds Config
  const [newRoundName, setNewRoundName] = useState("");
  const [newRoundDesc, setNewRoundDesc] = useState("");
  const [editingRound, setEditingRound] = useState<RecruitmentRoundItem | null>(null);
  const [editRoundName, setEditRoundName] = useState("");
  const [editRoundDesc, setEditRoundDesc] = useState("");
  const [isRoundPending, startRoundTransition] = useTransition();

  // Tab 4: Excel Report & Preview
  const [includeOfficialEmail, setIncludeOfficialEmail] = useState(false);
  const [includePersonalEmail, setIncludePersonalEmail] = useState(false);
  const [includeMobileNo, setIncludeMobileNo] = useState(false);
  const [exportSelectedOnly, setExportSelectedOnly] = useState(false);
  const [reportPreview, setReportPreview] = useState<DriveReportPreviewData | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  const refreshEligibleFromServer = () => {
    startSearchStudents(async () => {
      const res = await findEligibleStudentsForDriveAction({
        domainIds: [],
        matchMode: "ANY",
      });
      if (res.success && res.data) {
        setBatchStudents(res.data);
      } else if (res.error) {
        toast.error(res.error);
      }
    });
  };

  const handleUndoLastUpdate = (
    overrideState?: { snapshots: RoundResultSnapshot[]; previousRoundId: string }
  ) => {
    const target = overrideState ?? undoState;
    if (!target || target.snapshots.length === 0) return;
    startUndo(async () => {
      const res = await undoRoundResultsAction({
        driveId: drive.id,
        snapshots: target.snapshots,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to undo update.");
        return;
      }
      toast.success(`Restored ${res.data?.restoredCount ?? target.snapshots.length} applicant(s).`);
      setTargetRoundId(target.previousRoundId);
      setUndoState(null);
      router.refresh();
    });
  };

  const handleBulkOrSingleUpdate = (appIds: string[], isBulk = false) => {
    if (appIds.length === 0) {
      toast.error("Select at least one applicant.");
      return;
    }
    if (!targetRoundId) {
      toast.error("Select a recruitment round.");
      return;
    }
    const prevRoundId = targetRoundId;
    startUpdateResults(async () => {
      const res = await updateRoundResultsAction({
        driveId: drive.id,
        applicationIds: appIds,
        roundId: prevRoundId,
        result: targetResult,
        remarks: resultRemarks,
        advanceToNext,
        eliminateUnselected: isBulk && eliminateUnselected,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to update round results.");
        return;
      }
      const snapshots = res.data?.undoSnapshots ?? [];
      const nextUndo = snapshots.length > 0 ? { snapshots, previousRoundId: prevRoundId } : null;
      if (nextUndo) {
        setUndoState(nextUndo);
      }
      if (isBulk && res.data?.nextRoundId) {
        setTargetRoundId(res.data.nextRoundId);
      }
      const elimText =
        res.data?.eliminatedCount && res.data.eliminatedCount > 0
          ? `, removed ${res.data.eliminatedCount} unselected`
          : "";
      const placedText = res.data?.finallySelected
        ? ` (${res.data.finallySelected} marked PLACED)`
        : "";
      toast.success(
        `Updated ${res.data?.updated ?? 0} applicant(s)${elimText}${placedText}.`,
        nextUndo
          ? {
              action: {
                label: "Undo",
                onClick: () => handleUndoLastUpdate(nextUndo),
              },
            }
          : undefined
      );
      invalidateStudentProfileCache();
      setSelectedAppIds([]);
      setResultRemarks("");
      router.refresh();
    });
  };

  const runStudentFilter = (
    nextDomains = filterDomainIds,
    nextMode = matchMode,
    nextSection = filterSection,
    nextStatuses = filterStatuses
  ) => {
    setEligiblePage(1);
    if (batchStudents === null) {
      startSearchStudents(async () => {
        const res = await findEligibleStudentsForDriveAction({
          domainIds: nextDomains,
          matchMode: nextMode,
          section: nextSection,
          statuses: nextStatuses,
        });
        if (res.success && res.data) {
          setBatchStudents(res.data);
        } else if (res.error) {
          toast.error(res.error);
        }
      });
    }
  };

  const handleAddSelectedStudents = () => {
    if (selectedStudentIds.length === 0) {
      toast.error("Select at least one student.");
      return;
    }
    const allowPlaced = filterStatuses.includes("placed");
    startAddStudents(async () => {
      const res = await addStudentsToDriveAction({
        driveId: drive.id,
        studentIds: selectedStudentIds,
        allowPlaced,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to add students.");
        return;
      }
      toast.success(
        `Added ${res.data?.addedCount ?? 0} student(s) to drive.${
          res.data?.skippedCount ? ` (${res.data.skippedCount} skipped)` : ""
        }`
      );
      setSelectedStudentIds([]);
      router.refresh();
    });
  };

  const handleAddRound = () => {
    if (!newRoundName.trim()) {
      toast.error("Round name is required.");
      return;
    }
    startRoundTransition(async () => {
      const res = await addRoundAction(drive.id, {
        name: newRoundName.trim(),
        description: newRoundDesc.trim(),
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to add round.");
        return;
      }
      setNewRoundName("");
      setNewRoundDesc("");
      toast.success("Round added.");
      router.refresh();
    });
  };

  const handleSaveRoundEdit = () => {
    if (!editingRound || !editRoundName.trim()) return;
    startRoundTransition(async () => {
      const res = await updateRoundAction(drive.id, editingRound.id, {
        name: editRoundName.trim(),
        description: editRoundDesc.trim(),
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to update round.");
        return;
      }
      setEditingRound(null);
      toast.success("Round updated.");
      router.refresh();
    });
  };

  const handleDeleteRound = (roundId: string) => {
    startRoundTransition(async () => {
      const res = await deleteRoundAction(drive.id, roundId);
      if (!res.success) {
        toast.error(res.error ?? "Cannot delete round.");
        return;
      }
      toast.success("Round deleted.");
      router.refresh();
    });
  };

  const handleMoveRound = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= drive.rounds.length) return;
    const reordered = [...drive.rounds];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    startRoundTransition(async () => {
      const res = await reorderRoundsAction(
        drive.id,
        reordered.map((r) => r.id)
      );
      if (!res.success) {
        toast.error(res.error ?? "Failed to reorder rounds.");
        return;
      }
      toast.success("Rounds reordered.");
      router.refresh();
    });
  };

  const buildReportBody = (previewOnly: boolean) => {
    const parsedCgpa = filterMinCgpa.trim() ? Number(filterMinCgpa) : undefined;
    const parsedArrears = filterMaxArrears.trim()
      ? Number.parseInt(filterMaxArrears, 10)
      : undefined;
    const skills = filterSkills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      driveId: drive.id,
      domainIds: filterDomainIds,
      matchMode,
      section: filterSection,
      minCgpa: parsedCgpa !== undefined && !Number.isNaN(parsedCgpa) ? parsedCgpa : undefined,
      maxArrears:
        parsedArrears !== undefined && !Number.isNaN(parsedArrears)
          ? parsedArrears
          : undefined,
      skills,
      statuses: filterStatuses,
      selectedStudentIds: exportSelectedOnly ? selectedStudentIds : undefined,
      includeContacts: {
        officialEmail: includeOfficialEmail,
        personalEmail: includePersonalEmail,
        mobileNo: includeMobileNo,
      },
      previewOnly,
    };
  };

  const handlePreviewReport = async () => {
    setIsGeneratingReport(true);
    try {
      const res = await fetch("/api/exports/drive-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildReportBody(true)),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Failed to preview report.");
        return;
      }
      setReportPreview(json.preview);
    } catch {
      toast.error("Network error while generating preview.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleDownloadReport = async () => {
    setIsGeneratingReport(true);
    try {
      const res = await fetch("/api/exports/drive-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildReportBody(false)),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error ?? "Failed to export Excel report.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      a.download = match?.[1] ?? "company_drive_report.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Excel report downloaded.");
    } catch {
      toast.error("Failed to download Excel report.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Drive Header Summary */}
      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-xl font-bold">{drive.companyName}</CardTitle>
              <Badge variant="secondary" className="rounded-full capitalize">
                {drive.status}
              </Badge>
              <Badge variant="outline" className="rounded-full">
                Domain Mode: {drive.domainMatchMode}
              </Badge>
            </div>
            <CardDescription className="text-sm">
              {drive.title} • Role: <strong>{drive.jobRole}</strong> • Package:{" "}
              <strong>
                {drive.packageAmount !== null
                  ? `${drive.packageAmount} ${drive.packageUnit}`
                  : drive.packageRaw ?? "—"}
              </strong>
            </CardDescription>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {drive.requiredDomains.map((d) => (
                <Badge
                  key={d.id}
                  variant="secondary"
                  className="rounded-full bg-[#7367f0]/10 text-xs text-[#7367f0]"
                >
                  {d.name}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportExcelOpen(true)}
              className="rounded-xl border-[#7367f0]/40 text-[#7367f0] hover:bg-[#7367f0]/10"
            >
              <Upload className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Import Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditDriveOpen(true)} className="rounded-xl">
              <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Edit Drive
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f8f9fc] p-4 sm:grid-cols-5">
            <div>
              <div className="text-xs text-muted-foreground">Rounds</div>
              <div className="text-lg font-bold">{drive.roundsCount}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Applicants</div>
              <div className="text-lg font-bold">{drive.applicantsCount}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">In Progress</div>
              <div className="text-lg font-bold text-sky-600">{drive.inProgressCount}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Selected</div>
              <div className="text-lg font-bold text-emerald-600">{drive.selectedCount}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Eliminated</div>
              <div className="text-lg font-bold text-rose-600">{drive.eliminatedCount}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="applicants">
            Applicants & Results ({activeApplications.length})
          </TabsTrigger>
          <TabsTrigger value="eligible">
            Add Eligible Students{batchStudents !== null ? ` (${matchingStudents.length})` : ""}
          </TabsTrigger>
          <TabsTrigger value="rounds">
            Configure Rounds ({drive.roundsCount})
          </TabsTrigger>
          <TabsTrigger value="report">Excel Report & Preview</TabsTrigger>
        </TabsList>

        {/* TAB 1: APPLICANTS & ROUND RESULTS */}
        <TabsContent value="applicants" className="space-y-4">
          <Card className="rounded-2xl border border-border bg-white shadow-xs">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-bold">
                  Round-wise Result Management
                </CardTitle>
                <CardDescription>
                  Select one or more applicants below to update their round result individually or in bulk. Eliminated students are moved to the Company Round Sheet with their round details.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {undoState && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUndoing}
                    onClick={() => handleUndoLastUpdate()}
                    className="rounded-xl border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    {isUndoing ? "Undoing..." : `Undo Last (${undoState.snapshots.length})`}
                  </Button>
                )}
                {pendingCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setApplicantsPage(1);
                      setShowPending((prev) => !prev);
                    }}
                    className="rounded-xl text-xs"
                  >
                    {showPending ? `Hide Pending (${pendingCount})` : `Show Pending (${pendingCount})`}
                  </Button>
                )}
                {drive.eliminatedCount > 0 && (
                  <Link
                    href="/company-round-sheet"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                  >
                    {drive.eliminatedCount} Eliminated → Company Round Sheet
                  </Link>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 rounded-xl border bg-[#f8f9fc] p-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="min-w-0 space-y-1">
                  <Label className="text-xs">Target Round</Label>
                  <Select value={targetRoundId} onValueChange={(v) => setTargetRoundId(v ?? "")}>
                    <SelectTrigger className="w-full min-w-0 bg-white">
                      <SelectValue className="truncate">
                        {(() => {
                          const r = drive.rounds.find((item) => item.id === targetRoundId);
                          return r ? `${r.roundOrder}. ${r.name}` : "Select round";
                        })()}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {drive.rounds.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.roundOrder}. {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="min-w-0 space-y-1">
                  <Label className="text-xs">Result Status</Label>
                  <Select
                    value={targetResult}
                    onValueChange={(v) => setTargetResult((v ?? "PENDING") as RoundResult)}
                  >
                    <SelectTrigger className="w-full min-w-0 bg-white">
                      <SelectValue className="truncate">
                        {ROUND_RESULT_META[targetResult].label}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ROUND_RESULTS.map((res) => (
                        <SelectItem key={res} value={res}>
                          {ROUND_RESULT_META[res].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <Label className="text-xs">Remarks (optional)</Label>
                  <Input
                    value={resultRemarks}
                    onChange={(e) => setResultRemarks(e.target.value)}
                    placeholder="Feedback, elimination note, or offer note..."
                    className="bg-white"
                  />
                </div>

                <div className="flex flex-col justify-end gap-1.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <Checkbox
                      checked={advanceToNext}
                      onCheckedChange={(c) => setAdvanceToNext(c === true)}
                    />
                    <span>Advance SHORTLISTED / CLEARED to next round</span>
                  </label>
                  {(targetResult === "SHORTLISTED" || targetResult === "CLEARED") && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <Checkbox
                        checked={eliminateUnselected}
                        onCheckedChange={(c) => setEliminateUnselected(c === true)}
                      />
                      <span>Remove not-selected from list</span>
                    </label>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={isUpdatingResults || selectedAppIds.length === 0}
                      onClick={() => handleBulkOrSingleUpdate(selectedAppIds, true)}
                      className="flex-1 rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
                    >
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Update Selected ({selectedAppIds.length})
                    </Button>
                    {selectedAppIds.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isRemovingApps}
                        onClick={() =>
                          setRemoveTargetApps({
                            ids: selectedAppIds,
                            label: `${selectedAppIds.length} selected student(s)`,
                          })
                        }
                        className="rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        title="Remove selected students from this drive"
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        Remove ({selectedAppIds.length})
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border">
                <Table>
                  <TableHeader className="bg-[#f8f9fc]">
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={
                            activeApplications.length > 0 &&
                            selectedAppIds.length === activeApplications.length
                          }
                          onCheckedChange={(c) =>
                            setSelectedAppIds(
                              c === true ? activeApplications.map((a) => a.id) : []
                            )
                          }
                        />
                      </TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Register No</TableHead>
                      <TableHead>Roll No</TableHead>
                      <TableHead>Sec</TableHead>
                      <TableHead className="text-right">CGPA</TableHead>
                      <TableHead>Current Round</TableHead>
                      <TableHead>Current Result</TableHead>
                      <TableHead>Remarks</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeApplications.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} className="py-8 text-center text-sm text-muted-foreground">
                          {drive.applications.length === 0
                            ? 'No students added to this drive yet. Use "Import Excel" or the "Add Eligible Students" tab.'
                            : "No active applicants remaining in this drive. View eliminated records in the Company Round Sheet."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedApplications.map((app) => {
                        const checked = selectedAppIdSet.has(app.id);
                        const meta = ROUND_RESULT_META[app.currentResult];
                        return (
                          <TableRow key={app.id} className="hover:bg-[#fafbfe]">
                            <TableCell>
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(c) =>
                                  setSelectedAppIds((prev) =>
                                    c === true
                                      ? [...prev, app.id]
                                      : prev.filter((id) => id !== app.id)
                                  )
                                }
                              />
                            </TableCell>
                            <TableCell className="font-medium">{app.studentName}</TableCell>
                            <TableCell className="font-mono text-xs">{app.registerNo}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {app.rollNo ?? "—"}
                            </TableCell>
                            <TableCell>{app.section}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {app.cgpa !== null ? app.cgpa.toFixed(2) : "—"}
                            </TableCell>
                            <TableCell className="text-xs font-medium">
                              {app.currentRoundName
                                ? `${app.currentRoundOrder}. ${app.currentRoundName}`
                                : "—"}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={meta.badgeClassName}>
                                {meta.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-44 truncate text-xs text-muted-foreground">
                              {app.remarks ?? "—"}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={isUpdatingResults}
                                  onClick={() => handleBulkOrSingleUpdate([app.id])}
                                  title="Apply selected round & result to this student"
                                >
                                  Apply
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setJourneyApp(app)}
                                >
                                  <Eye className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                  Journey
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={isRemovingApps}
                                  onClick={() =>
                                    setRemoveTargetApps({
                                      ids: [app.id],
                                      label: app.studentName,
                                    })
                                  }
                                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                  title="Remove student from this drive"
                                >
                                  <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                  Remove
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
                {applicantsTotal > 0 && (
                  <PaginationBar
                    currentPage={currentApplicantsPage}
                    totalPages={applicantsTotalPages}
                    totalItems={applicantsTotal}
                    startIndex={applicantsStartIdx}
                    pageSize={applicantsPageSize}
                    onPageChange={setApplicantsPage}
                    onPageSizeChange={(nextSize) => {
                      setApplicantsPageSize(nextSize);
                      setApplicantsPage(1);
                    }}
                  />
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ADD ELIGIBLE STUDENTS */}
        <TabsContent value="eligible" className="space-y-4">
          <Card className="rounded-2xl border border-border bg-white shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                Domain & Eligibility Student Matcher
              </CardTitle>
              <CardDescription>
                Filter students by multiple required domains (ANY or ALL) and eligibility criteria. Already-placed students are excluded by default.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3 rounded-xl border bg-[#f8f9fc] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-semibold">Required Domains</Label>
                  <Select
                    value={matchMode}
                    onValueChange={(v) => {
                      const mode = (v ?? "ANY") as DomainMatchMode;
                      setMatchMode(mode);
                      runStudentFilter(filterDomainIds, mode, filterSection, filterStatuses);
                    }}
                  >
                    <SelectTrigger className="h-8 w-36 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ANY">Match ANY</SelectItem>
                      <SelectItem value="ALL">Match ALL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {domains.map((dom) => {
                    const active = filterDomainIds.includes(dom.id);
                    return (
                      <button
                        key={dom.id}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? filterDomainIds.filter((id) => id !== dom.id)
                            : [...filterDomainIds, dom.id];
                          setFilterDomainIds(next);
                          runStudentFilter(next, matchMode, filterSection, filterStatuses);
                        }}
                        className={`rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-[#111317] bg-[#111317] text-white"
                            : "border-border bg-white text-foreground hover:bg-muted"
                        }`}
                      >
                        {dom.name}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <Label className="text-xs">Section</Label>
                    <Select
                      value={filterSection}
                      onValueChange={(v) => {
                        const sec = (v ?? "ALL") as Section | "ALL";
                        setFilterSection(sec);
                        runStudentFilter(filterDomainIds, matchMode, sec, filterStatuses);
                      }}
                    >
                      <SelectTrigger className="mt-1 bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Sections</SelectItem>
                        {SECTIONS.map((s) => (
                          <SelectItem key={s} value={s}>
                            Section {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-xs">Min CGPA</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={filterMinCgpa}
                      onChange={(e) => setFilterMinCgpa(e.target.value)}
                      placeholder="7.0"
                      className="mt-1 bg-white"
                    />
                  </div>

                  <div>
                    <Label className="text-xs">Max Standing Arrears</Label>
                    <Input
                      type="number"
                      value={filterMaxArrears}
                      onChange={(e) => setFilterMaxArrears(e.target.value)}
                      placeholder="0"
                      className="mt-1 bg-white"
                    />
                  </div>

                  <div>
                    <Label className="text-xs">Skills (comma-separated)</Label>
                    <Input
                      value={filterSkills}
                      onChange={(e) => setFilterSkills(e.target.value)}
                      placeholder="React, Java"
                      className="mt-1 bg-white"
                    />
                  </div>

                  <div className="flex items-end gap-2">
                    <Button
                      variant="outline"
                      onClick={refreshEligibleFromServer}
                      disabled={isSearchingStudents}
                      className="w-full bg-white"
                    >
                      <Search className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      {isSearchingStudents ? "Refreshing..." : "Refresh Students"}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Overall Status:
                  </span>
                  {SELECTABLE_PLACEMENT_STATUSES.map((st) => (
                    <label key={st} className="flex cursor-pointer items-center gap-1.5 text-xs">
                      <Checkbox
                        checked={filterStatuses.includes(st)}
                        onCheckedChange={(c) => {
                          const next =
                            c === true
                              ? Array.from(new Set([...filterStatuses, st]))
                              : filterStatuses.filter((x) => x !== st);
                          setFilterStatuses(next);
                          runStudentFilter(filterDomainIds, matchMode, filterSection, next);
                        }}
                      />
                      <span className="capitalize">{st.replace("_", " ")}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {matchingStudents.length} matching student(s) found
                </span>
                <Button
                  size="sm"
                  disabled={isAddingStudents || selectedStudentIds.length === 0}
                  onClick={handleAddSelectedStudents}
                  className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
                >
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Add Selected to Drive ({selectedStudentIds.length})
                </Button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border">
                <Table>
                  <TableHeader className="bg-[#f8f9fc]">
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={
                            matchingStudents.length > 0 &&
                            selectedStudentIds.length ===
                              matchingStudents.filter(
                                (s) => !existingApplicantStudentIds.has(s.id)
                              ).length
                          }
                          onCheckedChange={(c) => {
                            if (c === true) {
                              setSelectedStudentIds(
                                matchingStudents
                                  .filter((s) => !existingApplicantStudentIds.has(s.id))
                                  .map((s) => s.id)
                              );
                            } else {
                              setSelectedStudentIds([]);
                            }
                          }}
                        />
                      </TableHead>
                      <TableHead>Register No</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Sec</TableHead>
                      <TableHead className="text-right">CGPA</TableHead>
                      <TableHead className="text-right">Arrears</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Domains</TableHead>
                      <TableHead>Drive State</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isSearchingStudents && batchStudents === null ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-8 text-center text-sm text-muted-foreground">
                          Loading eligible students...
                        </TableCell>
                      </TableRow>
                    ) : paginatedMatchingStudents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-8 text-center text-sm text-muted-foreground">
                          No students match the selected domain and eligibility filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedMatchingStudents.map((st) => {
                        const alreadyInDrive = existingApplicantStudentIds.has(st.id);
                        return (
                          <TableRow key={st.id}>
                            <TableCell>
                              <Checkbox
                                disabled={alreadyInDrive}
                                checked={selectedStudentIdSet.has(st.id)}
                                onCheckedChange={(c) =>
                                  setSelectedStudentIds((prev) =>
                                    c === true
                                      ? [...prev, st.id]
                                      : prev.filter((id) => id !== st.id)
                                  )
                                }
                              />
                            </TableCell>
                            <TableCell className="font-mono text-xs">{st.registerNo}</TableCell>
                            <TableCell className="font-medium">{st.name}</TableCell>
                            <TableCell>{st.section}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {st.cgpa !== null ? st.cgpa.toFixed(2) : "—"}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {st.standingArrears}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={st.status} />
                            </TableCell>
                            <TableCell>
                              <div className="flex max-w-xs flex-wrap gap-1">
                                {st.domains.map((d) => (
                                  <Badge key={d.id} variant="secondary" className="text-[11px]">
                                    {d.name}
                                  </Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell>
                              {alreadyInDrive ? (
                                <Badge variant="outline" className="text-[11px]">
                                  Already in Drive
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">Eligible</span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
                {eligibleTotal > 0 && (
                  <PaginationBar
                    currentPage={currentEligiblePage}
                    totalPages={eligibleTotalPages}
                    totalItems={eligibleTotal}
                    startIndex={eligibleStartIdx}
                    pageSize={eligiblePageSize}
                    onPageChange={setEligiblePage}
                    onPageSizeChange={(nextSize) => {
                      setEligiblePageSize(nextSize);
                      setEligiblePage(1);
                    }}
                  />
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: CONFIGURE ROUNDS */}
        <TabsContent value="rounds" className="space-y-4">
          <Card className="rounded-2xl border border-border bg-white shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                Recruitment Rounds Configuration
              </CardTitle>
              <CardDescription>
                Add, edit, reorder, or delete rounds. Rounds with existing student results cannot be deleted.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 rounded-xl border bg-[#f8f9fc] p-4 sm:grid-cols-3">
                <Input
                  value={newRoundName}
                  onChange={(e) => setNewRoundName(e.target.value)}
                  placeholder="New round name (e.g. System Design)"
                  className="bg-white"
                />
                <Input
                  value={newRoundDesc}
                  onChange={(e) => setNewRoundDesc(e.target.value)}
                  placeholder="Optional description"
                  className="bg-white"
                />
                <Button
                  onClick={handleAddRound}
                  disabled={isRoundPending}
                  className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
                >
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Add Round
                </Button>
              </div>

              <div className="space-y-2">
                {drive.rounds.map((round, index) => (
                  <div
                    key={round.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border bg-white p-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#111317] text-xs font-bold text-white">
                        {round.roundOrder}
                      </span>
                      <div>
                        <div className="text-sm font-semibold">{round.name}</div>
                        {round.description && (
                          <div className="text-xs text-muted-foreground">
                            {round.description}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={index === 0 || isRoundPending}
                        onClick={() => handleMoveRound(index, -1)}
                        title="Move up"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={index === drive.rounds.length - 1 || isRoundPending}
                        onClick={() => handleMoveRound(index, 1)}
                        title="Move down"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingRound(round);
                          setEditRoundName(round.name);
                          setEditRoundDesc(round.description ?? "");
                        }}
                        title="Edit round"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={round.hasDependentResults || isRoundPending}
                        onClick={() => handleDeleteRound(round.id)}
                        title={
                          round.hasDependentResults
                            ? "Cannot delete: dependent results exist"
                            : "Delete round"
                        }
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: EXCEL REPORT & PREVIEW */}
        <TabsContent value="report" className="space-y-4">
          <Card className="rounded-2xl border border-border bg-white shadow-xs">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <FileSpreadsheet className="h-4 w-4 text-[#7367f0]" aria-hidden="true" />
                Company-wise Domain Excel Report
              </CardTitle>
              <CardDescription>
                Generate a 3-sheet .xlsx workbook (STUDENT PROFILES, DOMAIN SUMMARY, COMPANY DRIVE DETAILS) using your current domain & eligibility filters.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 rounded-xl border bg-[#f8f9fc] p-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">
                    Approved Contact Details to Include
                  </Label>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex cursor-pointer items-center gap-2 text-xs">
                      <Checkbox
                        checked={includeOfficialEmail}
                        onCheckedChange={(c) => setIncludeOfficialEmail(c === true)}
                      />
                      <span>Official Email</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs">
                      <Checkbox
                        checked={includePersonalEmail}
                        onCheckedChange={(c) => setIncludePersonalEmail(c === true)}
                      />
                      <span>Personal Email</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs">
                      <Checkbox
                        checked={includeMobileNo}
                        onCheckedChange={(c) => setIncludeMobileNo(c === true)}
                      />
                      <span>Mobile Number</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Student Export Scope</Label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <Checkbox
                      checked={exportSelectedOnly}
                      disabled={selectedStudentIds.length === 0}
                      onCheckedChange={(c) => setExportSelectedOnly(c === true)}
                    />
                    <span>
                      Export manually selected students only ({selectedStudentIds.length} selected in Tab 2)
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  onClick={handlePreviewReport}
                  disabled={isGeneratingReport}
                >
                  <Eye className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {isGeneratingReport ? "Loading..." : "Preview Report"}
                </Button>
                <Button
                  onClick={handleDownloadReport}
                  disabled={isGeneratingReport}
                  className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
                >
                  <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Download .xlsx Report
                </Button>
              </div>

              {reportPreview && (
                <div className="space-y-4 rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div>
                      <h4 className="text-sm font-bold">
                        Preview: {reportPreview.companyName} — {reportPreview.jobRole}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Mode: {reportPreview.matchMode} • Criteria: {reportPreview.eligibilitySummary} • Date: {reportPreview.generatedDate}
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {reportPreview.students.length} matching students
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div className="rounded-lg border p-3">
                      <div className="mb-2 text-xs font-bold uppercase text-muted-foreground">
                        Sheet 2: Domain Summary
                      </div>
                      {reportPreview.domainSummary.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No domain breakdown.</p>
                      ) : (
                        <div className="space-y-1.5 text-xs">
                          {reportPreview.domainSummary.map((d) => (
                            <div key={d.domainName} className="flex justify-between">
                              <span>{d.domainName}</span>
                              <span className="font-semibold">
                                {d.matchingCount} matched / {d.selectedCount} selected
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="overflow-x-auto rounded-lg border lg:col-span-2">
                      <Table>
                        <TableHeader className="bg-[#f8f9fc]">
                          <TableRow>
                            <TableHead className="text-xs">S.No</TableHead>
                            <TableHead className="text-xs">Reg No</TableHead>
                            <TableHead className="text-xs">Name</TableHead>
                            <TableHead className="text-xs">Sec</TableHead>
                            <TableHead className="text-right text-xs">CGPA</TableHead>
                            <TableHead className="text-xs">Domains</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {reportPreview.students.slice(0, 15).map((st, idx) => (
                            <TableRow key={st.id}>
                              <TableCell className="text-xs">{idx + 1}</TableCell>
                              <TableCell className="font-mono text-xs">{st.registerNo}</TableCell>
                              <TableCell className="text-xs font-medium">{st.name}</TableCell>
                              <TableCell className="text-xs">{st.section}</TableCell>
                              <TableCell className="text-right text-xs tabular-nums">
                                {st.cgpa ?? "—"}
                              </TableCell>
                              <TableCell className="text-xs">
                                {st.domains.map((d) => d.name).join(", ") || "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Drive Dialog */}
      {editDriveOpen && (
        <DriveFormDialog
          open={editDriveOpen}
          onOpenChange={setEditDriveOpen}
          companies={companies}
          domains={domains}
          editingDrive={drive}
          onSaved={() => router.refresh()}
        />
      )}

      {/* Edit Round Dialog */}
      {editingRound && (
      <Dialog
        open={Boolean(editingRound)}
        onOpenChange={(open) => {
          if (!open) setEditingRound(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Recruitment Round</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Round Name</Label>
              <Input
                value={editRoundName}
                onChange={(e) => setEditRoundName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input
                value={editRoundDesc}
                onChange={(e) => setEditRoundDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRound(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveRoundEdit} disabled={isRoundPending}>
              Save Round
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}

      {/* Applicant Round Journey Dialog */}
      {journeyApp && (
      <Dialog
        open={Boolean(journeyApp)}
        onOpenChange={(open) => {
          if (!open) setJourneyApp(null);
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Recruitment Journey — {journeyApp?.studentName}
            </DialogTitle>
            <DialogDescription>
              {journeyApp?.registerNo} • Complete round-by-round history in {drive.companyName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {journeyApp?.history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No round updates recorded yet.</p>
            ) : (
              journeyApp?.history.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between gap-3 rounded-xl border p-3 text-sm"
                >
                  <div>
                    <div className="font-semibold">
                      Round {h.roundOrder}: {h.roundName}
                    </div>
                    {h.remarks && (
                      <div className="text-xs text-muted-foreground">{h.remarks}</div>
                    )}
                    <div className="text-[11px] text-muted-foreground">
                      {format(new Date(h.recordedAt), "dd MMM yyyy, HH:mm")}
                    </div>
                  </div>
                  <Badge variant="outline" className={ROUND_RESULT_META[h.result].badgeClassName}>
                    {ROUND_RESULT_META[h.result].label}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
      )}

      {importExcelOpen && (
        <ImportDriveStudentsDialog
          open={importExcelOpen}
          onOpenChange={setImportExcelOpen}
          driveId={drive.id}
          companyName={drive.companyName}
          driveTitle={drive.title}
          onImported={() => router.refresh()}
        />
      )}

      <ConfirmDialog
        open={Boolean(removeTargetApps)}
        onOpenChange={(open) => {
          if (!open) setRemoveTargetApps(null);
        }}
        title="Remove Student from Drive"
        description={`Are you sure you want to remove ${removeTargetApps?.label ?? "this student"} from ${drive.companyName} (${drive.title})? Their round history for this drive will also be removed.`}
        confirmLabel="Remove"
        variant="destructive"
        isLoading={isRemovingApps}
        onConfirm={handleConfirmRemoveApps}
      />
    </div>
  );
}
