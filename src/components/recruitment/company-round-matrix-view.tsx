"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Grid3X3, Search } from "lucide-react";
import { ExportButton } from "@/components/excel/export-button";
import { ImportButton } from "@/components/excel/import-button";
import {
  EditRoundDecisionDialog,
  type RoundDecisionTarget,
} from "@/components/recruitment/edit-round-decision-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SECTIONS, type PlacementStatus, type Section } from "@/constants";
import {
  matrixCellLabel,
  MATRIX_NOT_ELIGIBLE,
  type CompanyRoundMatrix,
  type MatrixOutcome,
} from "@/lib/round-sheet-matrix";

const STATUS_LABEL: Record<PlacementStatus, string> = {
  placed: "Placed",
  non_placed: "Non Placed",
  interested: "Non Placed",
  not_interested: "Not Interested",
  japanese_training: "Japanese Training",
};

const STATUS_FILTERS = ["ALL", "Placed", "Non Placed", "Japanese Training", "Not Interested"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

const OUTCOME_CLASS: Record<MatrixOutcome, string> = {
  PLACED: "bg-emerald-50 text-emerald-700 font-semibold",
  ELIMINATED: "bg-rose-50 text-rose-700",
  ATTENDED: "bg-sky-50 text-sky-700",
  ON_HOLD: "bg-amber-50 text-amber-700",
  ABSENT: "bg-zinc-100 text-zinc-600",
  NOT_ATTENDED: "bg-zinc-100 text-zinc-600",
  WITHDRAWN: "bg-zinc-100 text-zinc-600",
};

const LEGEND: Array<{ label: string; className: string }> = [
  { label: "Placed", className: OUTCOME_CLASS.PLACED },
  { label: "Eliminated R1…R5", className: OUTCOME_CLASS.ELIMINATED },
  { label: "Attended", className: OUTCOME_CLASS.ATTENDED },
  { label: "Absent / Not Attended", className: OUTCOME_CLASS.ABSENT },
  { label: "— Not Eligible", className: "text-muted-foreground" },
];

function genderShort(gender: string | null): string {
  const g = gender?.trim().toUpperCase() ?? "";
  if (g.startsWith("M")) return "M";
  if (g.startsWith("F")) return "F";
  return g;
}

export function CompanyRoundMatrixView({ matrix }: { matrix: CompanyRoundMatrix }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [section, setSection] = useState<Section | "ALL">("ALL");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [onlyParticipants, setOnlyParticipants] = useState(false);
  const [editTarget, setEditTarget] = useState<RoundDecisionTarget | null>(null);
  const deferredSearch = useDeferredValue(search);
  const deferredCompany = useDeferredValue(companySearch);

  const driveCount = matrix.drives.length;
  const lookup = useMemo(() => {
    const map = new Map<number, { outcome: MatrixOutcome; round: number }>();
    for (const [si, di, outcome, round] of matrix.cells) {
      map.set(si * driveCount + di, { outcome, round });
    }
    return map;
  }, [matrix.cells, driveCount]);

  const visibleDrives = useMemo(() => {
    const q = deferredCompany.trim().toLowerCase();
    return matrix.drives
      .map((drive, index) => ({ drive, index }))
      .filter(({ drive }) => !q || drive.title.toLowerCase().includes(q) || drive.companyName.toLowerCase().includes(q));
  }, [matrix.drives, deferredCompany]);

  const visibleStudents = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return matrix.students
      .map((student, index) => ({ student, index }))
      .filter(({ student, index }) => {
        if (section !== "ALL" && student.section !== section) return false;
        if (status !== "ALL" && (student.status ? STATUS_LABEL[student.status] : "") !== status) return false;
        if (q && !student.name.toLowerCase().includes(q) && !(student.rollNo ?? "").toLowerCase().includes(q) && !student.registerNo.toLowerCase().includes(q)) {
          return false;
        }
        if (onlyParticipants) {
          return visibleDrives.some(({ index: di }) => lookup.has(index * driveCount + di));
        }
        return true;
      });
  }, [matrix.students, deferredSearch, section, status, onlyParticipants, visibleDrives, lookup, driveCount]);

  const totals = useMemo(() => {
    const counts = { placed: 0, eliminated: 0, attended: 0, absent: 0 };
    for (const { index: si } of visibleStudents) {
      for (const { index: di } of visibleDrives) {
        const cell = lookup.get(si * driveCount + di);
        if (!cell) continue;
        if (cell.outcome === "PLACED") counts.placed += 1;
        else if (cell.outcome === "ELIMINATED") counts.eliminated += 1;
        else if (cell.outcome === "ATTENDED" || cell.outcome === "ON_HOLD") counts.attended += 1;
        else counts.absent += 1;
      }
    }
    return counts;
  }, [visibleStudents, visibleDrives, lookup, driveCount]);

  return (
    <Card className="rounded-2xl border border-border bg-white shadow-xs">
      <CardHeader className="space-y-4 pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-bold tracking-tight">
              <Grid3X3 className="h-4 w-4" aria-hidden="true" />
              Students × Companies ({visibleStudents.length} students, {visibleDrives.length} companies)
            </CardTitle>
            <CardDescription>
              The workbook&apos;s Company round Sheet. Click any cell to edit a student&apos;s round
              or decision (for example, selecting an eliminated student), or click a company to open
              its drive.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <ImportButton sheet="COMPANY_ROUND_SHEET" label="Import round sheet" />
            <ExportButton
              sheet="company-round-matrix"
              label="Export as workbook sheet"
              params={{ section: section !== "ALL" ? section : undefined }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, roll or register no"
              aria-label="Search students"
              className="pl-9"
            />
          </div>
          <Input
            value={companySearch}
            onChange={(e) => setCompanySearch(e.target.value)}
            placeholder="Filter companies"
            aria-label="Filter companies"
          />
          <Select value={section} onValueChange={(v) => setSection((v as Section | "ALL") ?? "ALL")}>
            <SelectTrigger aria-label="Section">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All sections</SelectItem>
              {SECTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  CSE {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(v) => setStatus((v as StatusFilter) ?? "ALL")}>
            <SelectTrigger aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s === "ALL" ? "All statuses" : s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={onlyParticipants}
              onChange={(e) => setOnlyParticipants(e.target.checked)}
              className="h-3.5 w-3.5"
            />
            Only students who took part in a listed company
          </label>
          <span className="text-muted-foreground">
            {totals.placed} placed • {totals.eliminated} eliminated • {totals.attended} in progress •{" "}
            {totals.absent} absent / not attended
          </span>
          <span className="flex flex-wrap gap-1.5">
            {LEGEND.map((l) => (
              <span key={l.label} className={`rounded px-1.5 py-0.5 ${l.className}`}>
                {l.label}
              </span>
            ))}
          </span>
        </div>
      </CardHeader>

      <CardContent>
        {matrix.drives.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No company drives yet. Create recruitment drives or import the Company round Sheet.
          </div>
        ) : (
          <div className="max-h-[70vh] overflow-auto rounded-xl border border-border/80">
            <table className="border-separate border-spacing-0 text-xs">
              <thead className="sticky top-0 z-20 bg-[#f8f9fc]">
                <tr>
                  <th className="sticky left-0 z-30 min-w-12 border-b border-r bg-[#f8f9fc] px-2 py-2 text-left font-semibold">S.no</th>
                  <th className="sticky left-12 z-30 min-w-24 border-b border-r bg-[#f8f9fc] px-2 py-2 text-left font-semibold">Roll No</th>
                  <th className="sticky left-36 z-30 min-w-48 border-b border-r bg-[#f8f9fc] px-2 py-2 text-left font-semibold">Name</th>
                  <th className="min-w-28 border-b border-r px-2 py-2 text-left font-semibold">Status</th>
                  <th className="min-w-16 border-b border-r px-2 py-2 text-left font-semibold">Dept</th>
                  <th className="min-w-12 border-b border-r px-2 py-2 text-left font-semibold">Gender</th>
                  {visibleDrives.map(({ drive }) => (
                    <th key={drive.id} className="min-w-28 max-w-40 border-b border-r px-2 py-2 text-left font-semibold">
                      <Link href={`/recruitment/${drive.id}`} className="line-clamp-2 hover:underline" title={drive.companyName}>
                        {drive.title}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map(({ student, index: si }, rowIdx) => (
                  <tr key={student.id} className="hover:bg-[#fafbfe]">
                    <td className="sticky left-0 z-10 border-b border-r bg-white px-2 py-1.5 tabular-nums text-muted-foreground">{rowIdx + 1}</td>
                    <td className="sticky left-12 z-10 border-b border-r bg-white px-2 py-1.5 font-medium">{student.rollNo ?? "—"}</td>
                    <td className="sticky left-36 z-10 border-b border-r bg-white px-2 py-1.5">{student.name}</td>
                    <td className="border-b border-r px-2 py-1.5">{student.status ? STATUS_LABEL[student.status] : "—"}</td>
                    <td className="border-b border-r px-2 py-1.5">CSE {student.section}</td>
                    <td className="border-b border-r px-2 py-1.5">{genderShort(student.gender)}</td>
                    {visibleDrives.map(({ drive, index: di }) => {
                      const cell = lookup.get(si * driveCount + di);
                      const openEditor = () =>
                        setEditTarget({
                          studentId: student.id,
                          studentName: student.name,
                          registerNo: student.registerNo,
                          rollNo: student.rollNo,
                          driveId: drive.id,
                          driveTitle: drive.title,
                          companyName: drive.companyName,
                        });
                      return cell ? (
                        <td
                          key={drive.id}
                          onClick={openEditor}
                          title="Click to edit round decision"
                          className={`cursor-pointer whitespace-nowrap border-b border-r px-2 py-1.5 transition-opacity hover:opacity-80 ${OUTCOME_CLASS[cell.outcome]}`}
                        >
                          {matrixCellLabel(cell.outcome, cell.round)}
                        </td>
                      ) : (
                        <td
                          key={drive.id}
                          onClick={openEditor}
                          title={`${MATRIX_NOT_ELIGIBLE} — click to add or update decision`}
                          className="cursor-pointer border-b border-r px-2 py-1.5 text-center text-muted-foreground/60 hover:bg-muted/40"
                        >
                          —
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <EditRoundDecisionDialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        target={editTarget}
        onSaved={() => router.refresh()}
      />
    </Card>
  );
}
