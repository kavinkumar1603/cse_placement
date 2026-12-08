"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createDriveAction,
  updateDriveAction,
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
import {
  DOMAIN_MATCH_MODES,
  DRIVE_STATUSES,
  SECTIONS,
  type DomainMatchMode,
  type DriveStatus,
  type Section,
} from "@/constants";
import type { DomainItem } from "@/services/domain.service";
import type { RecruitmentDriveSummary } from "@/services/recruitment.service";

interface DriveFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companies: Array<{ id: string; name: string }>;
  domains: DomainItem[];
  editingDrive?: RecruitmentDriveSummary | null;
  onSaved?: (driveId?: string) => void;
}

export function DriveFormDialog({
  open,
  onOpenChange,
  companies,
  domains,
  editingDrive,
  onSaved,
}: DriveFormDialogProps) {
  const isEdit = Boolean(editingDrive);
  const [companyId, setCompanyId] = useState(editingDrive?.companyId ?? companies[0]?.id ?? "");
  const [title, setTitle] = useState(editingDrive?.title ?? "");
  const [jobRole, setJobRole] = useState(editingDrive?.jobRole ?? "");
  const [packageAmount, setPackageAmount] = useState(
    editingDrive?.packageAmount !== null && editingDrive?.packageAmount !== undefined
      ? String(editingDrive.packageAmount)
      : ""
  );
  const [packageUnit, setPackageUnit] = useState(editingDrive?.packageUnit ?? "LPA");
  const [driveDate, setDriveDate] = useState(editingDrive?.driveDate ?? "");
  const [status, setStatus] = useState<DriveStatus>(editingDrive?.status ?? "active");
  const [domainMatchMode, setDomainMatchMode] = useState<DomainMatchMode>(
    editingDrive?.domainMatchMode ?? "ANY"
  );
  const [requiredDomainIds, setRequiredDomainIds] = useState<string[]>(
    editingDrive?.requiredDomains.map((d) => d.id) ?? []
  );
  const [minCgpa, setMinCgpa] = useState(
    editingDrive?.minCgpa !== null && editingDrive?.minCgpa !== undefined
      ? String(editingDrive.minCgpa)
      : ""
  );
  const [maxArrears, setMaxArrears] = useState(
    editingDrive?.maxArrears !== null && editingDrive?.maxArrears !== undefined
      ? String(editingDrive.maxArrears)
      : ""
  );
  const [allowedSections, setAllowedSections] = useState<Section[]>(
    editingDrive?.allowedSections ?? ["A", "B", "C", "D"]
  );
  const [roundsText, setRoundsText] = useState(
    "Profile Shortlisting, Online Assessment, Technical Round 1, Technical Round 2, HR Interview, Final Selection"
  );
  const [isPending, startTransition] = useTransition();

  const handleSubmit = () => {
    if (!companyId) {
      toast.error("Please select a company.");
      return;
    }
    const initialRounds = !isEdit
      ? roundsText
          .split(",")
          .map((r) => r.trim())
          .filter(Boolean)
      : undefined;

    const payload = {
      companyId,
      title,
      jobRole,
      packageAmount,
      packageUnit,
      packageRaw: packageAmount ? `${packageAmount} ${packageUnit}` : "",
      driveDate,
      status,
      domainMatchMode,
      requiredDomainIds,
      minCgpa,
      maxArrears,
      allowedSections,
      description: "",
      initialRounds,
    };

    startTransition(async () => {
      if (editingDrive) {
        const res = await updateDriveAction(editingDrive.id, payload);
        if (!res.success) {
          toast.error(res.error ?? "Failed to update drive.");
          return;
        }
        toast.success("Recruitment drive updated.");
        onOpenChange(false);
        onSaved?.(editingDrive.id);
      } else {
        const res = await createDriveAction(payload);
        if (!res.success) {
          toast.error(res.error ?? "Failed to create drive.");
          return;
        }
        toast.success("Recruitment drive created.");
        onOpenChange(false);
        onSaved?.(res.data?.driveId);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Recruitment Drive" : "Create Recruitment Drive"}
          </DialogTitle>
          <DialogDescription>
            Configure company, job role, package, required domains, and eligibility criteria.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 py-2 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Company</Label>
            <Select value={companyId} onValueChange={(v) => setCompanyId(v ?? "")}>
              <SelectTrigger>
                <SelectValue placeholder="Select company" />
              </SelectTrigger>
              <SelectContent>
                {companies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drive-title">Drive Title</Label>
            <Input
              id="drive-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. ABC Technologies 2028 Campus Drive"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-role">Job Role</Label>
            <Input
              id="job-role"
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              placeholder="e.g. Software Engineer"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="pkg-amount">Package</Label>
              <Input
                id="pkg-amount"
                type="number"
                step="0.01"
                value={packageAmount}
                onChange={(e) => setPackageAmount(e.target.value)}
                placeholder="8.5"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Unit</Label>
              <Select value={packageUnit} onValueChange={(v) => setPackageUnit(v ?? "LPA")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LPA">LPA</SelectItem>
                  <SelectItem value="INR">INR</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drive-date">Drive Date</Label>
            <Input
              id="drive-date"
              type="date"
              value={driveDate}
              onChange={(e) => setDriveDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Drive Status</Label>
            <Select value={status} onValueChange={(v) => setStatus((v ?? "active") as DriveStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DRIVE_STATUSES.map((st) => (
                  <SelectItem key={st} value={st} className="capitalize">
                    {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="min-cgpa">Min CGPA</Label>
            <Input
              id="min-cgpa"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={minCgpa}
              onChange={(e) => setMinCgpa(e.target.value)}
              placeholder="7.0"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="max-arrears">Max Standing Arrears</Label>
            <Input
              id="max-arrears"
              type="number"
              min="0"
              value={maxArrears}
              onChange={(e) => setMaxArrears(e.target.value)}
              placeholder="0"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Allowed Sections</Label>
            <div className="flex flex-wrap gap-3">
              {SECTIONS.map((sec) => (
                <label key={sec} className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={allowedSections.includes(sec)}
                    onCheckedChange={(checked) => {
                      if (checked === true) {
                        setAllowedSections((prev) => Array.from(new Set([...prev, sec])));
                      } else {
                        setAllowedSections((prev) => prev.filter((s) => s !== sec));
                      }
                    }}
                  />
                  <span>Section {sec}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-center justify-between">
              <Label>Required Technical Domains</Label>
              <Select
                value={domainMatchMode}
                onValueChange={(v) => setDomainMatchMode((v ?? "ANY") as DomainMatchMode)}
              >
                <SelectTrigger className="h-8 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOMAIN_MATCH_MODES.map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      Match {mode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border p-3 sm:grid-cols-2">
              {domains.map((dom) => (
                <label
                  key={dom.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg p-1 text-xs hover:bg-muted/60"
                >
                  <Checkbox
                    checked={requiredDomainIds.includes(dom.id)}
                    onCheckedChange={(checked) => {
                      if (checked === true) {
                        setRequiredDomainIds((prev) => [...prev, dom.id]);
                      } else {
                        setRequiredDomainIds((prev) => prev.filter((id) => id !== dom.id));
                      }
                    }}
                  />
                  <span>{dom.name}</span>
                </label>
              ))}
            </div>
          </div>

          {!isEdit && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="initial-rounds">Initial Recruitment Rounds (comma-separated)</Label>
              <Input
                id="initial-rounds"
                value={roundsText}
                onChange={(e) => setRoundsText(e.target.value)}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isPending}
            className="bg-[#7367f0] text-white hover:bg-[#6256e5]"
          >
            {isPending ? "Saving..." : isEdit ? "Save Changes" : "Create Drive"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
