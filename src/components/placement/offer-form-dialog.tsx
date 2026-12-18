"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { createOfferAction, updateOfferAction } from "@/app/(dashboard)/placed/actions";
import { invalidateCompanyStudentsCache } from "@/components/placement/company-detail-drawer";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  OFFER_TYPES,
  offerFormSchema,
  PACKAGE_UNITS,
  type OfferFormInput,
} from "@/lib/validations/placement";
import type { OfferFormOptions, PlacedOfferItem } from "@/services/placement.service";

interface OfferFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: OfferFormOptions;
  editingOffer?: {
    studentId: string;
    studentName: string;
    offer: PlacedOfferItem;
  } | null;
}

const CREATE_NEW_COMPANY = "__NEW__";

export function OfferFormDialog({
  open,
  onOpenChange,
  options,
  editingOffer,
}: OfferFormDialogProps) {
  const [studentQuery, setStudentQuery] = useState("");
  const [isPending, startTransition] = useTransition();
  const isEdit = Boolean(editingOffer);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<OfferFormInput>({
    resolver: zodResolver(offerFormSchema),
    defaultValues: {
      studentId: editingOffer?.studentId ?? "",
      companyId: editingOffer?.offer.companyId ?? "",
      newCompanyName: "",
      packageAmount:
        editingOffer?.offer.packageAmount != null
          ? String(editingOffer.offer.packageAmount)
          : "",
      packageUnit: (editingOffer?.offer.packageUnit as OfferFormInput["packageUnit"]) ?? "LPA",
      offerType: editingOffer?.offer.offerType ?? "Full Time",
      offerDate: editingOffer?.offer.offerDate ?? "",
      internshipDuration: editingOffer?.offer.internshipDuration ?? "",
      startDate: editingOffer?.offer.startDate ?? "",
      endDate: editingOffer?.offer.endDate ?? "",
      stipend: editingOffer?.offer.stipend ?? "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        studentId: editingOffer?.studentId ?? "",
        companyId: editingOffer?.offer.companyId ?? "",
        newCompanyName: "",
        packageAmount:
          editingOffer?.offer.packageAmount != null
            ? String(editingOffer.offer.packageAmount)
            : "",
        packageUnit: (editingOffer?.offer.packageUnit as OfferFormInput["packageUnit"]) ?? "LPA",
        offerType: editingOffer?.offer.offerType ?? "Full Time",
        offerDate: editingOffer?.offer.offerDate ?? "",
        internshipDuration: editingOffer?.offer.internshipDuration ?? "",
        startDate: editingOffer?.offer.startDate ?? "",
        endDate: editingOffer?.offer.endDate ?? "",
        stipend: editingOffer?.offer.stipend ?? "",
      });
    }
  }, [open, editingOffer, reset]);

  const selectedCompanyId = useWatch({ control, name: "companyId" });

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    const list = !q
      ? options.students.slice(0, 60)
      : options.students
          .filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.registerNo.toLowerCase().includes(q) ||
              (s.rollNo ?? "").toLowerCase().includes(q)
          )
          .slice(0, 60);

    if (editingOffer && !list.some((s) => s.id === editingOffer.studentId)) {
      return [
        {
          id: editingOffer.studentId,
          registerNo: "",
          rollNo: null,
          name: editingOffer.studentName,
          section: "A" as const,
        },
        ...list,
      ];
    }
    return list;
  }, [options.students, studentQuery, editingOffer]);

  const onSubmit = (values: OfferFormInput) => {
    startTransition(async () => {
      const payload: OfferFormInput = {
        ...values,
        companyId: values.companyId === CREATE_NEW_COMPANY ? "" : values.companyId,
      };
      const result = editingOffer
        ? await updateOfferAction(editingOffer.offer.offerId, payload)
        : await createOfferAction(payload);

      if (!result.success) {
        toast.error(result.error ?? "Unable to save offer.");
        return;
      }

      invalidateCompanyStudentsCache();
      invalidateStudentProfileCache(values.studentId);
      toast.success(isEdit ? "Offer updated." : "Placement offer added.");
      onOpenChange(false);
    });
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setStudentQuery("");
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Placement Offer" : "Add Placement Offer"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Update offer details for ${editingOffer?.studentName}.`
              : "Record a placement offer and optional internship details. First offer sets student status to Placed."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="offer-student">Student *</Label>
            {!isEdit && (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Filter students by name, register no, or roll no..."
                  className="pl-9"
                  disabled={isPending}
                />
              </div>
            )}
            <Controller
              control={control}
              name="studentId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => field.onChange(val)}
                  disabled={isPending || isEdit}
                >
                  <SelectTrigger id="offer-student" className="w-full">
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredStudents.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.registerNo ? `${s.registerNo} — ${s.name} (Sec ${s.section})` : s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.studentId && (
              <p role="alert" className="text-xs font-medium text-destructive">{errors.studentId.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="offer-company">Company *</Label>
              <Controller
                control={control}
                name="companyId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val)}
                    disabled={isPending}
                  >
                    <SelectTrigger id="offer-company" className="w-full">
                      <SelectValue placeholder="Select company" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={CREATE_NEW_COMPANY}>+ Create new company</SelectItem>
                      {options.companies.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.companyId && (
                <p role="alert" className="text-xs font-medium text-destructive">{errors.companyId.message}</p>
              )}
            </div>

            {selectedCompanyId === CREATE_NEW_COMPANY && (
              <div className="space-y-2">
                <Label htmlFor="new-company-name">New Company Name *</Label>
                <Input
                  id="new-company-name"
                  placeholder="e.g. Zoho Corporation"
                  disabled={isPending}
                  aria-invalid={errors.newCompanyName ? true : undefined}
                  {...register("newCompanyName")}
                />
                {errors.newCompanyName && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.newCompanyName.message}</p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="offer-type">Offer Type *</Label>
              <Controller
                control={control}
                name="offerType"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val)}
                    disabled={isPending}
                  >
                    <SelectTrigger id="offer-type" className="w-full">
                      <SelectValue placeholder="Select offer type" />
                    </SelectTrigger>
                    <SelectContent>
                      {OFFER_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="offer-package">Package Amount</Label>
              <div className="flex gap-2">
                <Input
                  id="offer-package"
                  inputMode="decimal"
                  placeholder="e.g. 6.5"
                  disabled={isPending}
                  aria-invalid={errors.packageAmount ? true : undefined}
                  {...register("packageAmount")}
                />
                <Controller
                  control={control}
                  name="packageUnit"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) => field.onChange(val)}
                      disabled={isPending}
                    >
                      <SelectTrigger className="w-32 shrink-0" aria-label="Package unit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PACKAGE_UNITS.map((unit) => (
                          <SelectItem key={unit} value={unit}>
                            {unit}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              {errors.packageAmount && (
                <p role="alert" className="text-xs font-medium text-destructive">{errors.packageAmount.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="offer-date">Offer Date</Label>
              <Input id="offer-date" type="date" disabled={isPending} {...register("offerDate")} />
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground">
              Internship Details{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="intern-duration">Internship Duration</Label>
                <Input
                  id="intern-duration"
                  placeholder="e.g. 6 Months"
                  disabled={isPending}
                  {...register("internshipDuration")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="intern-stipend">Stipend</Label>
                <Input
                  id="intern-stipend"
                  placeholder="e.g. 25,000 / month"
                  disabled={isPending}
                  {...register("stipend")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="intern-start">Starting On</Label>
                <Input id="intern-start" type="date" disabled={isPending} {...register("startDate")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="intern-end">Ending Date</Label>
                <Input id="intern-end" type="date" disabled={isPending} {...register("endDate")} />
              </div>
            </div>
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
              {isEdit ? "Save Offer" : "Add Offer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
