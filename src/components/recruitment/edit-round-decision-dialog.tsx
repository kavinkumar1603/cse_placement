"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  getDriveRoundEditorDataAction,
  upsertDriveCellDecisionAction,
} from "@/app/(dashboard)/recruitment/actions";
import { Button } from "@/components/ui/button";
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
import { ROUND_RESULTS, ROUND_RESULT_META, type RoundResult } from "@/constants";

export interface RoundDecisionTarget {
  studentId: string;
  studentName: string;
  registerNo: string;
  rollNo: string | null;
  driveId: string;
  driveTitle: string;
  companyName: string;
}

interface EditRoundDecisionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: RoundDecisionTarget | null;
  onSaved?: () => void;
}

export function EditRoundDecisionDialog({
  open,
  onOpenChange,
  target,
  onSaved,
}: EditRoundDecisionDialogProps) {
  const [loading, setLoading] = useState(false);
  const [rounds, setRounds] = useState<Array<{ id: string; name: string; roundOrder: number }>>([]);
  const [roundId, setRoundId] = useState("");
  const [result, setResult] = useState<RoundResult>("PENDING");
  const [remarks, setRemarks] = useState("");
  const [advanceToNext, setAdvanceToNext] = useState(false);
  const [hasExistingApp, setHasExistingApp] = useState(false);
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    if (!open || !target) return;
    let active = true;

    const load = async () => {
      await Promise.resolve();
      if (!active) return;
      setLoading(true);
      setAdvanceToNext(false);

      try {
        const res = await getDriveRoundEditorDataAction(target.driveId, target.studentId);
        if (!active) return;
        if (!res.success || !res.data) {
          toast.error(res.error ?? "Failed to load round details.");
          onOpenChange(false);
          return;
        }
        const { rounds: loadedRounds, application } = res.data;
        setRounds(loadedRounds);
        setHasExistingApp(Boolean(application));
        const defaultRound =
          application?.eliminatedRoundId ??
          application?.currentRoundId ??
          loadedRounds[0]?.id ??
          "";
        setRoundId(defaultRound);
        setResult(application?.currentResult ?? "PENDING");
        setRemarks(application?.remarks ?? "");
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [open, target, onOpenChange]);

  const handleSave = () => {
    if (!target || !roundId) {
      toast.error("Please select a recruitment round.");
      return;
    }

    startSaving(async () => {
      const res = await upsertDriveCellDecisionAction({
        driveId: target.driveId,
        studentId: target.studentId,
        roundId,
        result,
        remarks,
        advanceToNext:
          advanceToNext && (result === "CLEARED" || result === "SHORTLISTED"),
      });
      if (!res.success) {
        toast.error(res.error ?? "Unable to update round decision.");
        return;
      }
      toast.success(
        `Updated ${target.studentName} in ${target.companyName} (${ROUND_RESULT_META[result].label}).`
      );
      onOpenChange(false);
      onSaved?.();
    });
  };

  const selectedRound = rounds.find((r) => r.id === roundId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Round Decision</DialogTitle>
          <DialogDescription>
            {target
              ? `${target.studentName} (${target.rollNo || target.registerNo}) — ${target.companyName} (${target.driveTitle})`
              : "Update student round and outcome."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading rounds...
          </div>
        ) : rounds.length === 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            This drive has no recruitment rounds configured yet. Open the drive page to add rounds first.
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {!hasExistingApp && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                This student is not currently in this drive. Saving will add them and record the selected round outcome.
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Recruitment Round</Label>
              <Select value={roundId} onValueChange={(v) => setRoundId(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {selectedRound
                      ? `R${selectedRound.roundOrder}: ${selectedRound.name}`
                      : "Select round"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {rounds.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      R{r.roundOrder}: {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Decision / Result</Label>
              <Select value={result} onValueChange={(v) => setResult((v ?? "PENDING") as RoundResult)}>
                <SelectTrigger className="w-full">
                  <SelectValue>{ROUND_RESULT_META[result].label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ROUND_RESULTS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROUND_RESULT_META[r].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(result === "CLEARED" || result === "SHORTLISTED") && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <Checkbox
                  checked={advanceToNext}
                  onCheckedChange={(checked) => setAdvanceToNext(Boolean(checked))}
                />
                Advance to next round automatically
              </label>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="round-decision-remarks">Remarks (optional)</Label>
              <Input
                id="round-decision-remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Interview feedback, selection note, etc."
              />
            </div>

            {result === "FINALLY_SELECTED" && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                Marking <strong>Finally Selected</strong> automatically creates a placement offer and updates this student to <strong>Placed</strong> across the dashboard and student lists.
              </div>
            )}
          </div>
        )}

        <DialogFooter className="static mt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={loading || isSaving || rounds.length === 0}
            className="bg-[#7367f0] text-white hover:bg-[#6256e5]"
          >
            {isSaving ? "Saving..." : "Save Decision"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
