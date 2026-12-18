"use client";

import { useEffect, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { changeStudentStatusAction } from "@/app/(dashboard)/non-placed/actions";
import { invalidateStudentProfileCache } from "@/components/students/student-profile-drawer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SELECTABLE_PLACEMENT_STATUSES, STATUS_META } from "@/constants";
import { statusChangeSchema, type StatusChangeInput } from "@/lib/validations/student";
import type { StudentListItem } from "@/services/student.service";

interface StatusChangeDialogProps {
  student: StudentListItem | null;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function StatusChangeDialog({
  student,
  onOpenChange,
  onSuccess,
}: StatusChangeDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StatusChangeInput>({
    resolver: zodResolver(statusChangeSchema),
    defaultValues: {
      studentId: student?.id ?? "",
      status: student?.status ?? "non_placed",
      remarks: "",
    },
  });

  useEffect(() => {
    if (student) {
      reset({
        studentId: student.id,
        status: student.status,
        remarks: "",
      });
    }
  }, [student, reset]);

  const onSubmit = (values: StatusChangeInput) => {
    startTransition(async () => {
      const result = await changeStudentStatusAction(values);
      if (!result.success) {
        toast.error(result.error ?? "Failed to update status.");
        return;
      }
      invalidateStudentProfileCache(values.studentId);
      toast.success("Placement status updated.");
      onOpenChange(false);
      onSuccess?.();
    });
  };

  return (
    <Dialog open={Boolean(student)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change Placement Status</DialogTitle>
          <DialogDescription>
            {student
              ? `Update placement status for ${student.name} (${student.registerNo}).`
              : "Update student placement status."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="change-status-select">New Status *</Label>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => field.onChange(val)}
                  disabled={isPending}
                >
                  <SelectTrigger id="change-status-select" className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {SELECTABLE_PLACEMENT_STATUSES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="change-status-remarks">Remarks (optional)</Label>
            <Textarea
              id="change-status-remarks"
              rows={3}
              placeholder="Reason for status change"
              disabled={isPending}
              aria-invalid={errors.remarks ? true : undefined}
              {...register("remarks")}
            />
            {errors.remarks && (
              <p role="alert" className="text-xs font-medium text-destructive">{errors.remarks.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              Update Status
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
