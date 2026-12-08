"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  changeStaffRoleAction,
  createBatchAction,
  inviteStaffAction,
  setActiveBatchAction,
  toggleStaffActiveAction,
} from "@/app/(dashboard)/settings/actions";
import { ConfirmDialog } from "@/components/layout/confirm-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { inviteStaffSchema, type InviteStaffInput } from "@/lib/validations/admin";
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
  const [inviteOpen, setInviteOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [newBatchYear, setNewBatchYear] = useState("2029");
  const [confirmToggle, setConfirmToggle] = useState<StaffProfile | null>(null);
  const [isPending, startTransition] = useTransition();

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
          <Button type="button" onClick={() => setInviteOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />
            Invite Staff
          </Button>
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

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Department Staff</DialogTitle>
            <DialogDescription>
              Sends a Supabase Auth invitation email and provisions their staff profile.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onInviteSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="invite-name">Full Name</Label>
              <Input id="invite-name" disabled={isPending} {...register("fullName")} />
              {errors.fullName && (
                <p className="text-xs text-destructive">{errors.fullName.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                disabled={isPending}
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val)}
                    disabled={isPending}
                  >
                    <SelectTrigger id="invite-role">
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
            <div className="space-y-1.5">
              <Label htmlFor="batch-year">Batch Year</Label>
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
    </div>
  );
}
