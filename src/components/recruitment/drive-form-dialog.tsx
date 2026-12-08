"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  createCompanyForRecruitmentAction,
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

const DEFAULT_JOB_ROLES = [
  "Software Engineer",
  "Full Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "SDE-1",
  "Member Technical Staff",
  "Associate Software Engineer",
  "Graduate Engineer Trainee",
  "Data Analyst",
  "Data Scientist",
  "Cloud Engineer",
  "DevOps Engineer",
  "QA / Test Engineer",
  "Cybersecurity Analyst",
  "Mobile App Developer",
  "UI/UX Designer",
];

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
  const [companyOptions, setCompanyOptions] =
    useState<Array<{ id: string; name: string }>>(companies);
  const [companyId, setCompanyId] = useState(editingDrive?.companyId ?? companies[0]?.id ?? "");
  const [showNewCompany, setShowNewCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [newCompanyIndustry, setNewCompanyIndustry] = useState("");
  const [newCompanyWebsite, setNewCompanyWebsite] = useState("");
  const [isCreatingCompany, startCreateCompany] = useTransition();

  const [roleOptions, setRoleOptions] = useState<string[]>(() => {
    const set = new Set(DEFAULT_JOB_ROLES);
    if (editingDrive?.jobRole) set.add(editingDrive.jobRole);
    return Array.from(set);
  });
  const [customRoleMode, setCustomRoleMode] = useState(
    Boolean(editingDrive?.jobRole && !DEFAULT_JOB_ROLES.includes(editingDrive.jobRole))
  );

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

  const selectedCompanyName =
    companyOptions.find((c) => c.id === companyId)?.name ?? "Select company";

  const handleCreateCompany = () => {
    if (!newCompanyName.trim()) {
      toast.error("Company name is required.");
      return;
    }
    startCreateCompany(async () => {
      const res = await createCompanyForRecruitmentAction({
        name: newCompanyName.trim(),
        industry: newCompanyIndustry.trim(),
        website: newCompanyWebsite.trim(),
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to create company.");
        return;
      }
      const created = res.data;
      setCompanyOptions((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setCompanyId(created.id);
      setNewCompanyName("");
      setNewCompanyIndustry("");
      setNewCompanyWebsite("");
      setShowNewCompany(false);
      toast.success(`Company "${created.name}" created.`);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-full overflow-y-auto rounded-2xl p-6 sm:max-w-2xl">
        <DialogHeader className="space-y-1 pb-2">
          <DialogTitle className="text-lg font-bold tracking-tight">
            {isEdit ? "Edit Recruitment Drive" : "Create Recruitment Drive"}
          </DialogTitle>
          <DialogDescription>
            Configure company details, package, required domains, and eligibility criteria.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          {/* Drive Details */}
          <div className="space-y-3 rounded-xl border border-border/80 bg-[#f8f9fc]/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Drive Details
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-semibold">Company</Label>
                  <button
                    type="button"
                    onClick={() => setShowNewCompany((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7367f0] hover:underline"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {showNewCompany ? "Cancel" : "New Company"}
                  </button>
                </div>
                <Select value={companyId} onValueChange={(v) => setCompanyId(v ?? "")}>
                  <SelectTrigger className="h-9 w-full min-w-0 bg-white">
                    <SelectValue className="truncate">{selectedCompanyName}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {companyOptions.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="drive-title" className="text-xs font-semibold">
                  Drive Title
                </Label>
                <Input
                  id="drive-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Zoho 2028 Campus Drive"
                  className="h-9 bg-white"
                />
              </div>

              {showNewCompany && (
                <div className="space-y-3 rounded-xl border border-[#7367f0]/30 bg-white p-3 sm:col-span-2">
                  <p className="text-xs font-semibold text-[#7367f0]">
                    Add New Company
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Input
                      value={newCompanyName}
                      onChange={(e) => setNewCompanyName(e.target.value)}
                      placeholder="Company name *"
                      className="h-8 text-xs"
                    />
                    <Input
                      value={newCompanyIndustry}
                      onChange={(e) => setNewCompanyIndustry(e.target.value)}
                      placeholder="Industry (optional)"
                      className="h-8 text-xs"
                    />
                    <Input
                      value={newCompanyWebsite}
                      onChange={(e) => setNewCompanyWebsite(e.target.value)}
                      placeholder="Website (optional)"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isCreatingCompany}
                      onClick={handleCreateCompany}
                      className="h-8 rounded-lg bg-[#7367f0] text-xs text-white hover:bg-[#6256e5]"
                    >
                      {isCreatingCompany ? "Creating..." : "Save & Select Company"}
                    </Button>
                  </div>
                </div>
              )}

              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="job-role" className="text-xs font-semibold">
                    Job Role
                  </Label>
                  <button
                    type="button"
                    onClick={() => setCustomRoleMode((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7367f0] hover:underline"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {customRoleMode ? "Choose Preset" : "Custom Role"}
                  </button>
                </div>
                {customRoleMode ? (
                  <div className="flex gap-1.5">
                    <Input
                      id="job-role"
                      value={jobRole}
                      onChange={(e) => setJobRole(e.target.value)}
                      placeholder="Enter new job role..."
                      className="h-9 bg-white"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0 rounded-lg text-xs"
                      onClick={() => {
                        const trimmed = jobRole.trim();
                        if (!trimmed) return;
                        if (!roleOptions.includes(trimmed)) {
                          setRoleOptions((prev) => [trimmed, ...prev]);
                        }
                        setCustomRoleMode(false);
                        toast.success(`Role "${trimmed}" selected.`);
                      }}
                    >
                      Use
                    </Button>
                  </div>
                ) : (
                  <Select
                    value={jobRole}
                    onValueChange={(v) => setJobRole(v ?? "")}
                  >
                    <SelectTrigger className="h-9 w-full min-w-0 bg-white">
                      <SelectValue className="truncate">
                        {jobRole || "Select or add role"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {roleOptions.map((role) => (
                        <SelectItem key={role} value={role}>
                          {role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="grid min-w-0 grid-cols-3 gap-2">
                <div className="col-span-2 min-w-0 space-y-1.5">
                  <Label htmlFor="pkg-amount" className="text-xs font-semibold">
                    Package
                  </Label>
                  <Input
                    id="pkg-amount"
                    type="number"
                    step="0.01"
                    value={packageAmount}
                    onChange={(e) => setPackageAmount(e.target.value)}
                    placeholder="8.5"
                    className="h-9 bg-white"
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label className="text-xs font-semibold">Unit</Label>
                  <Select value={packageUnit} onValueChange={(v) => setPackageUnit(v ?? "LPA")}>
                    <SelectTrigger className="h-9 w-full bg-white">
                      <SelectValue>{packageUnit}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LPA">LPA</SelectItem>
                      <SelectItem value="INR">INR</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="drive-date" className="text-xs font-semibold">
                  Drive Date
                </Label>
                <Input
                  id="drive-date"
                  type="date"
                  value={driveDate}
                  onChange={(e) => setDriveDate(e.target.value)}
                  className="h-9 bg-white"
                />
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label className="text-xs font-semibold">Drive Status</Label>
                <Select value={status} onValueChange={(v) => setStatus((v ?? "active") as DriveStatus)}>
                  <SelectTrigger className="h-9 w-full bg-white capitalize">
                    <SelectValue className="capitalize">{status}</SelectValue>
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
            </div>
          </div>

          {/* Eligibility Criteria */}
          <div className="space-y-3 rounded-xl border border-border/80 bg-[#f8f9fc]/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Eligibility Criteria
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="min-cgpa" className="text-xs font-semibold">
                  Min CGPA
                </Label>
                <Input
                  id="min-cgpa"
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={minCgpa}
                  onChange={(e) => setMinCgpa(e.target.value)}
                  placeholder="7.0"
                  className="h-9 bg-white"
                />
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="max-arrears" className="text-xs font-semibold">
                  Max Standing Arrears
                </Label>
                <Input
                  id="max-arrears"
                  type="number"
                  min="0"
                  value={maxArrears}
                  onChange={(e) => setMaxArrears(e.target.value)}
                  placeholder="0"
                  className="h-9 bg-white"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <Label className="text-xs font-semibold">Allowed Sections</Label>
              <div className="flex flex-wrap gap-2.5">
                {SECTIONS.map((sec) => {
                  const checked = allowedSections.includes(sec);
                  return (
                    <label
                      key={sec}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        checked
                          ? "border-[#7367f0] bg-[#7367f0]/10 text-[#7367f0]"
                          : "border-border bg-white text-muted-foreground hover:bg-muted/50"
                      }`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(isChecked) => {
                          if (isChecked === true) {
                            setAllowedSections((prev) => Array.from(new Set([...prev, sec])));
                          } else {
                            setAllowedSections((prev) => prev.filter((s) => s !== sec));
                          }
                        }}
                      />
                      <span>Section {sec}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Required Technical Domains */}
          <div className="space-y-3 rounded-xl border border-border/80 bg-[#f8f9fc]/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Required Technical Domains
              </p>
              <Select
                value={domainMatchMode}
                onValueChange={(v) => setDomainMatchMode((v ?? "ANY") as DomainMatchMode)}
              >
                <SelectTrigger className="h-8 w-36 bg-white text-xs">
                  <SelectValue>{`Match ${domainMatchMode}`}</SelectValue>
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
            <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-border bg-white p-3 sm:grid-cols-2">
              {domains.map((dom) => (
                <label
                  key={dom.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium hover:bg-muted/60"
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
                  <span className="truncate">{dom.name}</span>
                </label>
              ))}
            </div>
          </div>

          {!isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="initial-rounds" className="text-xs font-semibold">
                Initial Recruitment Rounds (comma-separated)
              </Label>
              <Input
                id="initial-rounds"
                value={roundsText}
                onChange={(e) => setRoundsText(e.target.value)}
                className="h-9 bg-white"
              />
            </div>
          )}
        </div>

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isPending}
            className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
          >
            {isPending ? "Saving..." : isEdit ? "Save Changes" : "Create Drive"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
