import { z } from "zod";
import { PLACEMENT_STATUSES, SECTIONS } from "@/constants";

function optionalRangeNumber(label: string, min: number, max: number) {
  return z
    .string()
    .trim()
    .refine(
      (val) => {
        if (val === "") return true;
        const num = Number(val);
        return !Number.isNaN(num) && num >= min && num <= max;
      },
      { message: `${label} must be between ${min} and ${max}` }
    );
}

function optionalNonNegativeInt(label: string) {
  return z
    .string()
    .trim()
    .refine(
      (val) => {
        if (val === "") return true;
        const num = Number(val);
        return Number.isInteger(num) && num >= 0;
      },
      { message: `${label} must be a whole number (0 or more)` }
    );
}

function optionalMobile() {
  return z
    .string()
    .trim()
    .refine((val) => val === "" || /^[0-9]{10}$/.test(val), {
      message: "Enter a valid 10-digit mobile number",
    });
}

function optionalEmail() {
  return z
    .string()
    .trim()
    .refine((val) => val === "" || z.string().email().safeParse(val).success, {
      message: "Enter a valid email address",
    });
}

export const studentFormSchema = z.object({
  // Personal
  register_no: z
    .string()
    .trim()
    .min(3, "Register No is required")
    .max(40, "Register No is too long"),
  roll_no: z.string().trim().max(40, "Roll No is too long"),
  name: z.string().trim().min(2, "Student name is required").max(120),
  section: z.enum(SECTIONS, { message: "Section must be A, B, C, or D" }),
  gender: z.string().trim().max(20),
  dob: z.string().trim(),
  category: z.string().trim().max(40),
  hosteller_dayscholar: z.string().trim().max(40),
  aspirations: z.string().trim().max(200),

  // Academic
  tenth_percent: optionalRangeNumber("10th %", 0, 100),
  tenth_board: z.string().trim().max(60),
  twelfth_percent: optionalRangeNumber("12th %", 0, 100),
  twelfth_board: z.string().trim().max(60),
  diploma_percent: optionalRangeNumber("Diploma %", 0, 100),
  cgpa: optionalRangeNumber("CGPA", 0, 10),
  cgpa_semester: optionalRangeNumber("CGPA Semester", 1, 8),
  arrear_status: z.string().trim().max(40),
  standing_arrears: optionalNonNegativeInt("Standing arrears"),
  history_of_arrear: optionalNonNegativeInt("History of arrear"),

  // Contact
  mobile_no: optionalMobile(),
  alt_mobile_no: optionalMobile(),
  official_email: optionalEmail(),
  personal_email: optionalEmail(),
  address: z.string().trim().max(400),

  // Status
  status: z.enum(PLACEMENT_STATUSES),
  remarks: z.string().trim().max(300),
});

export type StudentFormInput = z.infer<typeof studentFormSchema>;

export const statusChangeSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  status: z.enum(PLACEMENT_STATUSES),
  remarks: z.string().trim().max(300),
});

export type StatusChangeInput = z.infer<typeof statusChangeSchema>;
