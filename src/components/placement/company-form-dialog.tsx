"use client";

import { useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createCompanyAction, updateCompanyAction } from "@/app/(dashboard)/statistics/actions";
import { invalidateCompanyStudentsCache } from "@/components/placement/company-detail-drawer";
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
import { companySchema, type CompanyInput } from "@/lib/validations/company";

interface CompanyFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company?: {
    id: string;
    name: string;
  } | null;
}

export function CompanyFormDialog({ open, onOpenChange, company }: CompanyFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const isEdit = Boolean(company);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CompanyInput>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: company?.name ?? "",
      industry: "",
      website: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: company?.name ?? "",
        industry: "",
        website: "",
      });
    }
  }, [open, company, reset]);

  const onSubmit = (values: CompanyInput) => {
    startTransition(async () => {
      const result = company
        ? await updateCompanyAction(company.id, values)
        : await createCompanyAction(values);

      if (!result.success) {
        toast.error(result.error ?? "Operation failed.");
        return;
      }

      if (company) {
        invalidateCompanyStudentsCache(company.id);
      }
      toast.success(isEdit ? "Company updated." : "Company added.");
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Company" : "Add Company"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update company details. Duplicate company names are prevented."
              : "Register a recruiting company for placement tracking."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="company-name">Company Name *</Label>
            <Input
              id="company-name"
              placeholder="e.g. Zoho Corporation"
              disabled={isPending}
              aria-invalid={errors.name ? true : undefined}
              {...register("name")}
            />
            {errors.name && (
              <p role="alert" className="text-xs font-medium text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="company-industry">Industry (optional)</Label>
            <Input
              id="company-industry"
              placeholder="e.g. SaaS / Product"
              disabled={isPending}
              aria-invalid={errors.industry ? true : undefined}
              {...register("industry")}
            />
            {errors.industry && (
              <p role="alert" className="text-xs font-medium text-destructive">{errors.industry.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="company-website">Website (optional)</Label>
            <Input
              id="company-website"
              type="url"
              placeholder="https://example.com"
              disabled={isPending}
              aria-invalid={errors.website ? true : undefined}
              {...register("website")}
            />
            {errors.website && (
              <p role="alert" className="text-xs font-medium text-destructive">{errors.website.message}</p>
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
              {isEdit ? "Save Changes" : "Create Company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
