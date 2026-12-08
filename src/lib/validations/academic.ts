import { z } from "zod";

export const semesterRecordSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  semester: z.number().int().min(1, "Semester must be 1–8").max(8, "Semester must be 1–8"),
  cgpa: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (val === "") return true;
        const num = Number(val);
        return !Number.isNaN(num) && num >= 0 && num <= 10;
      },
      { message: "CGPA must be between 0 and 10" }
    ),
  arrearStatus: z.string().trim().max(40),
  standingArrears: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (val === "") return true;
        const num = Number(val);
        return Number.isInteger(num) && num >= 0;
      },
      { message: "Standing arrears must be 0 or more" }
    ),
});

export type SemesterRecordInput = z.infer<typeof semesterRecordSchema>;
