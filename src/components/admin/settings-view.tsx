"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  changeStaffRoleAction,
  clearAllDataAction,
  createBatchAction,
  createStaffAction,
  inviteStaffAction,
  setActiveBatchAction,
  toggleStaffActiveAction,
} from "@/app/(dashboard)/settings/actions";
import { ConfirmDialog } from "@/components/layout/confirm-dialog";
import { PageHeader } from "@/components/layout/page-header";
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
import {
  createStaffSchema,
  inviteStaffSchema,
  type CreateStaffInput,
  type InviteStaffInput,
} from "@/lib/validations/admin";
import type { BatchRecord } from "@/services/batch.service";
import type { StaffProfile, StaffRole } from "@/types/auth";

interface SettingsViewProps {
  currentUserId: string;
  staffList: StaffProfile[];
  batches: BatchRecord[];
}

export function SettingsView({
  currentUserId,
  staffList,
  batches,
}: SettingsViewProps) {
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [newBatchYear, setNewBatchYear] = useState("2029");
  const [confirmToggle, setConfirmToggle] = useState<StaffProfile | null>(null);
  const [clearDataOpen, setClearDataOpen] = useState(false);
  const [clearConfirmInput, setClearConfirmInput] = useState("");
  const [clearAcknowledged, setClearAcknowledged] = useState(false);
  const [copiedPhrase, setCopiedPhrase] = useState(false);
  const [isPending, startTransition] = useTransition();

  const activeBatch = batches.find((b) => b.is_active) ?? batches[0] ?? null;
  const expectedClearPhrase = activeBatch
    ? `cse-placement-batch${activeBatch.batch_year}`
    : "cse-placement-batch2028";

  const handleCopyPhrase = async () => {
    try {
      await navigator.clipboard.writeText(expectedClearPhrase);
      setCopiedPhrase(true);
      setTimeout(() => setCopiedPhrase(false), 2000);
    } catch {
      toast.error("Unable to copy. Please type the confirmation phrase manually.");
    }
  };

  const handleClearAllData = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch) {
      toast.error("No active batch found.");
      return;
    }
    if (!clearAcknowledged || clearConfirmInput.trim() !== expectedClearPhrase) {
      toast.error(`Type "${expectedClearPhrase}" and confirm the acknowledgment box.`);
      return;
    }

    startTransition(async () => {
      const res = await clearAllDataAction({
        batchId: activeBatch.id,
        confirmationText: clearConfirmInput.trim(),
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to clear portal data.");
        return;
      }
      toast.success("All placement, student, company, and drive data cleared.");
      setClearDataOpen(false);
      setClearConfirmInput("");
      setClearAcknowledged(false);
    });
  };

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteStaffInput>({
    resolver: zodResolver(inviteStaffSchema),
    defaultValues: {
      fullName: "",
      email: "",
      role: "coordinator",
    },
  });

  const createUserForm = useForm<CreateStaffInput>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      role: "coordinator",
    },
  });

  const onCreateUserSubmit = (values: CreateStaffInput) => {
    startTransition(async () => {
      const result = await createStaffAction(values);
      if (!result.success) {
        toast.error(result.error ?? "Failed to create user.");
        return;
      }
      toast.success(`User account created for ${values.email}. They can sign in immediately.`);
      createUserForm.reset();
      setShowCreatePassword(false);
      setCreateUserOpen(false);
    });
  };

  const onInviteSubmit = (values: InviteStaffInput) => {
    startTransition(async () => {
      const result = await inviteStaffAction(values);
      if (!result.success) {
        toast.error(result.error ?? "Failed to invite staff.");
        return;
      }
      toast.success(`Invitation sent to ${values.email}.`);
      reset();
      setInviteOpen(false);
    });
  };

  const handleRoleChange = (staffId: string, role: StaffRole) => {
    startTransition(async () => {
      const result = await changeStaffRoleAction(staffId, role);
      if (!result.success) {
        toast.error(result.error ?? "Failed to update role.");
        return;
      }
      toast.success("Staff role updated.");
    });
  };

  const handleConfirmToggle = () => {
    if (!confirmToggle) return;
    startTransition(async () => {
      const result = await toggleStaffActiveAction(
        confirmToggle.id,
        !confirmToggle.is_active
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to update staff status.");
        return;
      }
      toast.success(
        confirmToggle.is_active ? "Staff account deactivated." : "Staff account reactivated."
      );
      setConfirmToggle(null);
    });
  };

  const handleAddBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const year = Number.parseInt(newBatchYear, 10);
    startTransition(async () => {
      const result = await createBatchAction(year);
      if (!result.success) {
        toast.error(result.error ?? "Failed to create batch.");
        return;
      }
      toast.success(`Batch ${year} created.`);
      setBatchOpen(false);
    });
  };

  const handleActivateBatch = (batchId: string, year: number) => {
    startTransition(async () => {
      const result = await setActiveBatchAction(batchId);
      if (!result.success) {
        toast.error(result.error ?? "Failed to activate batch.");
        return;
      }
      toast.success(`Batch ${year} is now active.`);
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Settings"
        description="Manage department placement staff accounts and active academic batches."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setInviteOpen(true)}
              className="rounded-xl"
            >
              <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />
              Invite by Email
            </Button>
              <Button
              type="button"
              onClick={() => setCreateUserOpen(true)}
              className="rounded-xl bg-[#0D9488] text-white hover:bg-[#0F766E]"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Create User
            </Button>
          </div>
        }
      />

      <Card className="rounded-xl border shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Department Staff</CardTitle>
          <CardDescription>
            Only invited admins and coordinators can access the portal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/60">
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffList.map((member) => {
                  const isSelf = member.id === currentUserId;
                  return (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">
                        {member.full_name}
                        {isSelf && (
                          <Badge variant="outline" className="ml-2 text-[10px]">
                            You
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{member.email}</TableCell>
                      <TableCell>
                        <Select
                          value={member.role}
                          disabled={isPending || isSelf}
                          onValueChange={(val) =>
                            handleRoleChange(member.id, (val as StaffRole) ?? member.role)
                          }
                        >
                          <SelectTrigger className="h-8 w-36 capitalize">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="coordinator">Coordinator</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            member.is_active
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-600"
                          }
                        >
                          {member.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending || isSelf}
                          onClick={() => setConfirmToggle(member)}
                        >
                          {member.is_active ? "Deactivate" : "Reactivate"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-rose-200 bg-rose-50/30 shadow-xs">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Danger Zone — Reset Portal Data
            </CardTitle>
            <CardDescription className="text-rose-900/75">
              Permanently delete all uploaded students, placement offers, companies, recruitment drives,
              round results, domain assignments, and import logs. Staff accounts, batches, and master domains are preserved.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="destructive"
            disabled={!activeBatch || isPending}
            onClick={() => {
              setClearConfirmInput("");
              setClearAcknowledged(false);
              setClearDataOpen(true);
            }}
            className="shrink-0 rounded-xl"
          >
            <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
            Clear Entire Data
          </Button>
        </CardHeader>
      </Card>

      <Card className="rounded-xl border shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">Batch Management</CardTitle>
            <CardDescription>
              Select which graduating batch is active across the portal.
            </CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setBatchOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Add Batch
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/60">
                <TableRow>
                  <TableHead>Batch Year</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((batch) => (
                  <TableRow key={batch.id}>
                    <TableCell className="font-semibold">{batch.batch_year}</TableCell>
                    <TableCell>{batch.department}</TableCell>
                    <TableCell>
                      {batch.is_active ? (
                        <Badge className="bg-emerald-600 text-white">
                          <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!batch.is_active && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleActivateBatch(batch.id, batch.batch_year)}
                        >
                          Set Active
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-rose-200 bg-rose-50/30 shadow-xs">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Danger Zone — Reset Portal Data
            </CardTitle>
            <CardDescription className="text-rose-900/75">
              Permanently delete all uploaded students, placement offers, companies, recruitment drives,
              round results, domain assignments, and import logs. Staff accounts, batches, and master domains are preserved.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="destructive"
            disabled={!activeBatch || isPending}
            onClick={() => {
              setClearConfirmInput("");
              setClearAcknowledged(false);
              setClearDataOpen(true);
            }}
            className="shrink-0 rounded-xl"
          >
            <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
            Clear Entire Data
          </Button>
        </CardHeader>
      </Card>

      <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Staff User</DialogTitle>
            <DialogDescription>
              Create an active department staff account with a password so they can sign in immediately.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createUserForm.handleSubmit(onCreateUserSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="create-name">Full Name *</Label>
              <Input
                id="create-name"
                placeholder="e.g. Priya Sharma"
                disabled={isPending}
                aria-invalid={createUserForm.formState.errors.fullName ? true : undefined}
                {...createUserForm.register("fullName")}
              />
              {createUserForm.formState.errors.fullName && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {createUserForm.formState.errors.fullName.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-email">Email *</Label>
              <Input
                id="create-email"
                type="email"
                placeholder="staff@sece.ac.in"
                disabled={isPending}
                aria-invalid={createUserForm.formState.errors.email ? true : undefined}
                {...createUserForm.register("email")}
              />
              {createUserForm.formState.errors.email && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {createUserForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-password">Password *</Label>
              <div className="relative">
                <Input
                  id="create-password"
                  type={showCreatePassword ? "text" : "password"}
                  placeholder="Minimum 8 characters"
                  className="pr-10"
                  disabled={isPending}
                  aria-invalid={createUserForm.formState.errors.password ? true : undefined}
                  {...createUserForm.register("password")}
                />
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={() => setShowCreatePassword((prev) => !prev)}
                  aria-label={showCreatePassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showCreatePassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {createUserForm.formState.errors.password && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {createUserForm.formState.errors.password.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-role">Role *</Label>
              <Controller
                control={createUserForm.control}
                name="role"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val)}
                    disabled={isPending}
                  >
                    <SelectTrigger id="create-role" className="w-full">
                      <SelectValue>
                        {field.value === "admin" ? "Admin" : "Coordinator"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="coordinator">Coordinator</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateUserOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-[#7367f0] text-white hover:bg-[#6256e5]"
              >
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                Create User
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Department Staff</DialogTitle>
            <DialogDescription>
              Sends a Supabase Auth invitation email and provisions their staff profile.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onInviteSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-name">Full Name *</Label>
              <Input id="invite-name" disabled={isPending} aria-invalid={errors.fullName ? true : undefined} {...register("fullName")} />
              {errors.fullName && (
                <p role="alert" className="text-xs font-medium text-destructive">{errors.fullName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email *</Label>
              <Input
                id="invite-email"
                type="email"
                disabled={isPending}
                aria-invalid={errors.email ? true : undefined}
                {...register("email")}
              />
              {errors.email && (
                <p role="alert" className="text-xs font-medium text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-role">Role *</Label>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val)}
                    disabled={isPending}
                  >
                    <SelectTrigger id="invite-role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="coordinator">Coordinator</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInviteOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                Send Invite
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={batchOpen} onOpenChange={setBatchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Batch Year</DialogTitle>
            <DialogDescription>
              Create a new graduating batch for CSE placement tracking.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddBatch} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="batch-year">Batch Year *</Label>
              <Input
                id="batch-year"
                type="number"
                min="2020"
                max="2100"
                value={newBatchYear}
                onChange={(e) => setNewBatchYear(e.target.value)}
                disabled={isPending}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBatchOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                Create Batch
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        onOpenChange={(open) => {
          if (!open) setConfirmToggle(null);
        }}
        title={confirmToggle?.is_active ? "Deactivate Staff Account" : "Reactivate Staff Account"}
        description={
          confirmToggle?.is_active
            ? `${confirmToggle.full_name} will immediately lose access to the portal.`
            : `${confirmToggle?.full_name} will regain access to the portal.`
        }
        confirmLabel={confirmToggle?.is_active ? "Deactivate" : "Reactivate"}
        variant={confirmToggle?.is_active ? "destructive" : "default"}
        isLoading={isPending}
        onConfirm={handleConfirmToggle}
      />

      <Dialog
        open={clearDataOpen}
        onOpenChange={(open) => {
          setClearDataOpen(open);
          if (!open) {
            setClearConfirmInput("");
            setClearAcknowledged(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Confirm Clear Entire Data
            </DialogTitle>
            <DialogDescription>
              This will permanently erase all student records, offers, companies, drives, round outcomes,
              and import history. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleClearAllData} className="space-y-4">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 space-y-2">
              <p className="font-medium">
                To verify, copy and paste the confirmation phrase below:
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2">
                <code className="font-mono text-xs font-bold text-rose-700 select-all">
                  {expectedClearPhrase}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyPhrase}
                  className="h-7 px-2 text-xs text-rose-700 hover:bg-rose-100"
                >
                  {copiedPhrase ? (
                    <>
                      <Check className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="clear-confirm-phrase">Confirmation Phrase *</Label>
              <Input
                id="clear-confirm-phrase"
                value={clearConfirmInput}
                onChange={(e) => setClearConfirmInput(e.target.value)}
                placeholder={expectedClearPhrase}
                autoComplete="off"
                disabled={isPending}
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground">
              <Checkbox
                checked={clearAcknowledged}
                onCheckedChange={(checked) => setClearAcknowledged(Boolean(checked))}
                disabled={isPending}
                className="mt-0.5"
              />
              <span>
                I understand that all uploaded student, company, offer, and recruitment drive data will be permanently deleted.
              </span>
            </label>

            <DialogFooter className="static mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setClearDataOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={
                  isPending ||
                  !clearAcknowledged ||
                  clearConfirmInput.trim() !== expectedClearPhrase
                }
              >
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                Permanently Clear All Data
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
