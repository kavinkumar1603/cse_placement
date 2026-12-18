"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createStudentAction, updateStudentAction } from "@/app/(dashboard)/non-placed/actions";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ARREAR_STATUSES,
  SECTIONS,
  SELECTABLE_PLACEMENT_STATUSES,
  STATUS_META,
} from "@/constants";
import { studentFormSchema, type StudentFormInput } from "@/lib/validations/student";
import type { StudentListItem } from "@/services/student.service";

interface StudentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student?: StudentListItem | null;
  defaultStatus?: StudentFormInput["status"];
}

function toFormDefaults(
  student?: StudentListItem | null,
  defaultStatus: StudentFormInput["status"] = "non_placed"
): StudentFormInput {
  return {
    register_no: student?.registerNo ?? "",
    roll_no: student?.rollNo ?? "",
    name: student?.name ?? "",
    section: student?.section ?? "A",
    gender: student?.gender ?? "",
    dob: student?.dob ?? "",
    category: student?.category ?? "",
    hosteller_dayscholar: student?.hostellerDayscholar ?? "",
    aspirations: student?.aspirations ?? "",
    tenth_percent: student?.tenthPercent != null ? String(student.tenthPercent) : "",
    tenth_board: student?.tenthBoard ?? "",
    twelfth_percent: student?.twelfthPercent != null ? String(student.twelfthPercent) : "",
    twelfth_board: student?.twelfthBoard ?? "",
    diploma_percent: student?.diplomaPercent != null ? String(student.diplomaPercent) : "",
    cgpa: student?.cgpa != null ? String(student.cgpa) : "",
    cgpa_semester: student?.cgpaSemester != null ? String(student.cgpaSemester) : "",
    arrear_status: student?.arrearStatus ?? "",
    standing_arrears: student ? String(student.standingArrears) : "0",
    history_of_arrear: student ? String(student.historyOfArrear) : "0",
    mobile_no: student?.mobileNo ?? "",
    alt_mobile_no: student?.altMobileNo ?? "",
    official_email: student?.officialEmail ?? "",
    personal_email: student?.personalEmail ?? "",
    address: student?.address ?? "",
    status: student?.status ?? defaultStatus,
    remarks: student?.remarks ?? "",
  };
}

const TAB_ORDER = ["personal", "academic", "contact", "status"] as const;

const FIELD_TAB: Record<string, (typeof TAB_ORDER)[number]> = {
  register_no: "personal",
  roll_no: "personal",
  name: "personal",
  section: "personal",
  dob: "personal",
  gender: "personal",
  category: "personal",
  hosteller_dayscholar: "personal",
  aspirations: "personal",
  tenth_percent: "academic",
  tenth_board: "academic",
  twelfth_percent: "academic",
  twelfth_board: "academic",
  diploma_percent: "academic",
  cgpa: "academic",
  cgpa_semester: "academic",
  arrear_status: "academic",
  standing_arrears: "academic",
  history_of_arrear: "academic",
  mobile_no: "contact",
  alt_mobile_no: "contact",
  official_email: "contact",
  personal_email: "contact",
  address: "contact",
  status: "status",
  remarks: "status",
};

const NOT_SPECIFIED = "__none__";

export function StudentFormDialog({
  open,
  onOpenChange,
  student,
  defaultStatus = "non_placed",
}: StudentFormDialogProps) {
  const [activeTab, setActiveTab] = useState("personal");
  const [isPending, startTransition] = useTransition();
  const isEdit = Boolean(student);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StudentFormInput>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: toFormDefaults(student, defaultStatus),
  });

  useEffect(() => {
    if (open) {
      reset(toFormDefaults(student, defaultStatus));
    }
  }, [open, student, defaultStatus, reset]);

  const onSubmit = (values: StudentFormInput) => {
    startTransition(async () => {
      const result = student
        ? await updateStudentAction(student.id, values)
        : await createStudentAction(values);

      if (!result.success) {
        toast.error(result.error ?? "Unable to save student.");
        return;
      }

      if (student) {
        invalidateStudentProfileCache(student.id);
      }
      toast.success(isEdit ? "Student updated." : "Student created.");
      onOpenChange(false);
    });
  };

  // Errors can sit on a tab that is not open: jump to the first tab with one.
  const onInvalid = (fieldErrors: FieldErrors<StudentFormInput>) => {
    const firstTab = TAB_ORDER.find((tab) =>
      Object.keys(fieldErrors).some((field) => FIELD_TAB[field] === tab)
    );
    if (firstTab) setActiveTab(firstTab);
    toast.error("Please fix the highlighted fields.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Student" : "Add Student"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Update details for ${student?.name} (${student?.registerNo}).`
              : "Create a student profile with personal, academic, contact, and status details."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="personal">Personal</TabsTrigger>
              <TabsTrigger value="academic">Academic</TabsTrigger>
              <TabsTrigger value="contact">Contact</TabsTrigger>
              <TabsTrigger value="status">Status</TabsTrigger>
            </TabsList>

            <TabsContent value="personal" className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="register_no">Register No *</Label>
                <Input id="register_no" placeholder="e.g. 722823104001" disabled={isPending} aria-invalid={errors.register_no ? true : undefined} {...register("register_no")} />
                {errors.register_no && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.register_no.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="roll_no">Roll No</Label>
                <Input id="roll_no" placeholder="e.g. 23CS001" disabled={isPending} aria-invalid={errors.roll_no ? true : undefined} {...register("roll_no")} />
                {errors.roll_no && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.roll_no.message}</p>
                )}
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="name">Student Name *</Label>
                <Input id="name" placeholder="Name with initial after name" disabled={isPending} aria-invalid={errors.name ? true : undefined} {...register("name")} />
                {errors.name && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="section">Section *</Label>
                <Controller
                  control={control}
                  name="section"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) => field.onChange(val)}
                      disabled={isPending}
                    >
                      <SelectTrigger id="section" className="w-full">
                        <SelectValue placeholder="Select section" />
                      </SelectTrigger>
                      <SelectContent>
                        {SECTIONS.map((sec) => (
                          <SelectItem key={sec} value={sec}>
                            Section {sec}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.section && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.section.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="dob">Date of Birth</Label>
                <Input id="dob" type="date" disabled={isPending} {...register("dob")} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="gender">Gender</Label>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field }) => (
                    <Select
                      value={field.value || NOT_SPECIFIED}
                      onValueChange={(val) => field.onChange(val === NOT_SPECIFIED ? "" : val)}
                      disabled={isPending}
                    >
                      <SelectTrigger id="gender" className="w-full">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NOT_SPECIFIED}>Not specified</SelectItem>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Controller
                  control={control}
                  name="category"
                  render={({ field }) => (
                    <Select
                      value={field.value || NOT_SPECIFIED}
                      onValueChange={(val) => field.onChange(val === NOT_SPECIFIED ? "" : val)}
                      disabled={isPending}
                    >
                      <SelectTrigger id="category" className="w-full">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NOT_SPECIFIED}>Not specified</SelectItem>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="hosteller_dayscholar">Hosteller / Dayscholar</Label>
                <Controller
                  control={control}
                  name="hosteller_dayscholar"
                  render={({ field }) => (
                    <Select
                      value={field.value || NOT_SPECIFIED}
                      onValueChange={(val) => field.onChange(val === NOT_SPECIFIED ? "" : val)}
                      disabled={isPending}
                    >
                      <SelectTrigger id="hosteller_dayscholar" className="w-full">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NOT_SPECIFIED}>Not specified</SelectItem>
                        <SelectItem value="Hosteller">Hosteller</SelectItem>
                        <SelectItem value="Dayscholar">Dayscholar</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="aspirations">Aspirations (optional)</Label>
                <Input
                  id="aspirations"
                  placeholder="Higher studies / Entrepreneurship"
                  disabled={isPending}
                  {...register("aspirations")}
                />
              </div>
            </TabsContent>

            <TabsContent value="academic" className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tenth_percent">10th %</Label>
                <Input id="tenth_percent" inputMode="decimal" placeholder="e.g. 92.4" disabled={isPending} aria-invalid={errors.tenth_percent ? true : undefined} {...register("tenth_percent")} />
                {errors.tenth_percent && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.tenth_percent.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="tenth_board">10th Board</Label>
                <Input id="tenth_board" placeholder="e.g. State Board / CBSE" disabled={isPending} {...register("tenth_board")} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="twelfth_percent">12th %</Label>
                <Input id="twelfth_percent" inputMode="decimal" placeholder="e.g. 88" disabled={isPending} aria-invalid={errors.twelfth_percent ? true : undefined} {...register("twelfth_percent")} />
                {errors.twelfth_percent && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.twelfth_percent.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="twelfth_board">12th Board</Label>
                <Input id="twelfth_board" placeholder="e.g. State Board / CBSE" disabled={isPending} {...register("twelfth_board")} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="diploma_percent">Diploma %</Label>
                <Input id="diploma_percent" inputMode="decimal" placeholder="e.g. 85" disabled={isPending} aria-invalid={errors.diploma_percent ? true : undefined} {...register("diploma_percent")} />
                {errors.diploma_percent && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.diploma_percent.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="cgpa">Latest CGPA</Label>
                <Input id="cgpa" inputMode="decimal" placeholder="e.g. 8.25" disabled={isPending} aria-invalid={errors.cgpa ? true : undefined} {...register("cgpa")} />
                {errors.cgpa && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.cgpa.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="cgpa_semester">CGPA Semester (1–8)</Label>
                <Input id="cgpa_semester" inputMode="numeric" placeholder="e.g. 5" disabled={isPending} aria-invalid={errors.cgpa_semester ? true : undefined} {...register("cgpa_semester")} />
                {errors.cgpa_semester && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.cgpa_semester.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="arrear_status">Arrear Status</Label>
                <Controller
                  control={control}
                  name="arrear_status"
                  render={({ field }) => (
                    <Select
                      value={field.value || "NONE"}
                      onValueChange={(val) => field.onChange(val === "NONE" ? "" : val)}
                      disabled={isPending}
                    >
                      <SelectTrigger id="arrear_status" className="w-full">
                        <SelectValue placeholder="Select arrear status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">Not Specified</SelectItem>
                        {ARREAR_STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="standing_arrears">Standing Arrears</Label>
                <Input id="standing_arrears" inputMode="numeric" placeholder="0" disabled={isPending} aria-invalid={errors.standing_arrears ? true : undefined} {...register("standing_arrears")} />
                {errors.standing_arrears && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.standing_arrears.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="history_of_arrear">History of Arrear (Count)</Label>
                <Input id="history_of_arrear" inputMode="numeric" placeholder="0" disabled={isPending} aria-invalid={errors.history_of_arrear ? true : undefined} {...register("history_of_arrear")} />
                {errors.history_of_arrear && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.history_of_arrear.message}</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="contact" className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="mobile_no">Student Mobile No</Label>
                <Input
                  id="mobile_no"
                  type="tel"
                  inputMode="tel"
                  placeholder="10-digit mobile"
                  disabled={isPending}
                  aria-invalid={errors.mobile_no ? true : undefined}
                  {...register("mobile_no")}
                />
                {errors.mobile_no && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.mobile_no.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="alt_mobile_no">Alternate Mobile No</Label>
                <Input
                  id="alt_mobile_no"
                  type="tel"
                  inputMode="tel"
                  placeholder="10-digit mobile"
                  disabled={isPending}
                  aria-invalid={errors.alt_mobile_no ? true : undefined}
                  {...register("alt_mobile_no")}
                />
                {errors.alt_mobile_no && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.alt_mobile_no.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="official_email">Official Email Id</Label>
                <Input
                  id="official_email"
                  type="email"
                  disabled={isPending}
                  aria-invalid={errors.official_email ? true : undefined}
                  {...register("official_email")}
                />
                {errors.official_email && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.official_email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="personal_email">Personal Email Id</Label>
                <Input
                  id="personal_email"
                  type="email"
                  disabled={isPending}
                  aria-invalid={errors.personal_email ? true : undefined}
                  {...register("personal_email")}
                />
                {errors.personal_email && (
                  <p role="alert" className="text-xs font-medium text-destructive">{errors.personal_email.message}</p>
                )}
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="address">Address</Label>
                <Textarea id="address" rows={3} disabled={isPending} {...register("address")} />
              </div>
            </TabsContent>

            <TabsContent value="status" className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="status">Placement Status *</Label>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) => field.onChange(val)}
                      disabled={isPending}
                    >
                      <SelectTrigger id="status" className="w-full">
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
                <Label htmlFor="remarks">Remarks (optional)</Label>
                <Textarea
                  id="remarks"
                  rows={3}
                  placeholder="Optional note for status change history"
                  disabled={isPending}
                  {...register("remarks")}
                />
              </div>
            </TabsContent>
          </Tabs>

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
              {isEdit ? "Save Changes" : "Create Student"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
