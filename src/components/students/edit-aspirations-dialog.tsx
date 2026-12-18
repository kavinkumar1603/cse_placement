"use client";

import { useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { updateAspirationsAction } from "@/app/(dashboard)/not-interested/actions";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import type { StudentListItem } from "@/services/student.service";

const formSchema = z.object({
  aspirations: z.string().trim().max(200, "Aspirations must be 200 characters or fewer"),
  remarks: z.string().trim().max(300, "Reason must be 300 characters or fewer"),
});

type FormValues = z.infer<typeof formSchema>;

interface EditAspirationsDialogProps {
  student: StudentListItem | null;
  onOpenChange: (open: boolean) => void;
}

export function EditAspirationsDialog({ student, onOpenChange }: EditAspirationsDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      aspirations: student?.aspirations ?? "",
      remarks: student?.remarks ?? "",
    },
  });

  useEffect(() => {
    if (student) {
      reset({
        aspirations: student.aspirations ?? "",
        remarks: student.remarks ?? "",
      });
    }
  }, [student, reset]);

  const onSubmit = (values: FormValues) => {
    if (!student) return;
    startTransition(async () => {
      const result = await updateAspirationsAction({
        studentId: student.id,
        aspirations: values.aspirations,
        remarks: values.remarks,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to update aspirations.");
        return;
      }

      toast.success("Aspirations and reason updated.");
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={Boolean(student)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Aspirations & Reason</DialogTitle>
          <DialogDescription>
            {student
              ? `Update post-graduation plans for ${student.name} (${student.registerNo}).`
              : "Update student aspirations."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-aspirations">Aspirations</Label>
            <Input
              id="edit-aspirations"
              placeholder="e.g. Higher Studies (MS / GATE / MBA), Entrepreneurship"
              disabled={isPending}
              aria-invalid={errors.aspirations ? true : undefined}
              {...register("aspirations")}
            />
            {errors.aspirations && (
              <p role="alert" className="text-xs font-medium text-destructive">{errors.aspirations.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-reason">Reason / Remarks (optional)</Label>
            <Textarea
              id="edit-reason"
              rows={3}
              placeholder="Optional notes on opting out of campus placements"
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
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
