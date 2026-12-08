import { describe, expect, it } from "vitest";
import { semesterRecordSchema } from "@/lib/validations/academic";
import { createBatchSchema, inviteStaffSchema } from "@/lib/validations/admin";
import { loginSchema } from "@/lib/validations/auth";
import { companySchema } from "@/lib/validations/company";
import { offerFormSchema } from "@/lib/validations/placement";
import { studentFormSchema } from "@/lib/validations/student";

describe("Zod validation schemas", () => {
  it("validates login credentials", () => {
    expect(loginSchema.safeParse({ email: "staff@sece.ac.in", password: "secret" }).success).toBe(
      true
    );
    expect(loginSchema.safeParse({ email: "bad", password: "" }).success).toBe(false);
  });

  it("validates company details", () => {
    expect(companySchema.safeParse({ name: "Acme Corp", industry: "", website: "" }).success).toBe(
      true
    );
    expect(companySchema.safeParse({ name: "A" }).success).toBe(false);
  });

  it("validates student form with 10-digit mobile and 0-10 CGPA", () => {
    const validStudent = {
      register_no: "713524CS001",
      roll_no: "24CS001",
      name: "Demo Student",
      section: "A",
      gender: "Female",
      dob: "2006-05-10",
      category: "BC",
      hosteller_dayscholar: "Hosteller",
      aspirations: "",
      tenth_percent: "92.5",
      tenth_board: "State",
      twelfth_percent: "90.0",
      twelfth_board: "State",
      diploma_percent: "",
      cgpa: "8.75",
      cgpa_semester: "5",
      arrear_status: "No Arrear",
      standing_arrears: "0",
      history_of_arrear: "0",
      mobile_no: "9876543210",
      alt_mobile_no: "",
      official_email: "demo@sece.ac.in",
      personal_email: "",
      address: "Coimbatore",
      status: "non_placed",
      remarks: "",
    };
    expect(studentFormSchema.safeParse(validStudent).success).toBe(true);
    expect(
      studentFormSchema.safeParse({ ...validStudent, cgpa: "10.5", mobile_no: "123" }).success
    ).toBe(false);
  });

  it("validates placement offer requires existing or new company", () => {
    const base = {
      studentId: "11111111-1111-4111-8111-111111111111",
      companyId: "",
      newCompanyName: "",
      packageAmount: "6.5",
      packageUnit: "LPA" as const,
      offerType: "Full Time",
      offerDate: "",
      internshipDuration: "",
      startDate: "",
      endDate: "",
      stipend: "",
    };
    expect(offerFormSchema.safeParse(base).success).toBe(false);
    expect(offerFormSchema.safeParse({ ...base, newCompanyName: "Acme" }).success).toBe(true);
  });

  it("validates semester CGPA record bounds", () => {
    expect(
      semesterRecordSchema.safeParse({
        studentId: "11111111-1111-4111-8111-111111111111",
        semester: 5,
        cgpa: "8.5",
        arrearStatus: "No Arrear",
        standingArrears: "0",
      }).success
    ).toBe(true);
    expect(
      semesterRecordSchema.safeParse({
        studentId: "11111111-1111-4111-8111-111111111111",
        semester: 9,
        cgpa: "11",
        arrearStatus: "",
        standingArrears: "-1",
      }).success
    ).toBe(false);
  });

  it("validates admin invite and batch schemas", () => {
    expect(
      inviteStaffSchema.safeParse({
        fullName: "Coordinator One",
        email: "coord@sece.ac.in",
        role: "coordinator",
      }).success
    ).toBe(true);
    expect(createBatchSchema.safeParse({ batchYear: 2028 }).success).toBe(true);
    expect(createBatchSchema.safeParse({ batchYear: 1999 }).success).toBe(false);
  });
});
