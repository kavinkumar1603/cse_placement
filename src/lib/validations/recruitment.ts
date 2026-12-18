import { z } from "zod";
import {
  DOMAIN_MATCH_MODES,
  DRIVE_STATUSES,
  PLACEMENT_STATUSES,
  ROUND_RESULTS,
  SECTIONS,
} from "@/constants";

export const domainSchema = z.object({
  name: z.string().trim().min(2, "Domain name is required").max(80),
  description: z.string().trim().max(300).optional().default(""),
});

export type DomainInput = z.infer<typeof domainSchema>;

export const studentDomainsUpdateSchema = z.object({
  studentId: z.string().uuid(),
  domainIds: z.array(z.string().uuid()).max(50),
  skills: z.array(z.string().trim().min(1).max(50)).max(50).optional(),
});

export type StudentDomainsUpdateInput = z.infer<typeof studentDomainsUpdateSchema>;

export const recruitmentDriveSchema = z.object({
  companyId: z.string().uuid("Select a company"),
  title: z.string().trim().min(2, "Drive title is required").max(150),
  jobRole: z.string().trim().min(2, "Job role is required").max(120),
  packageAmount: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (val) => !val || (!Number.isNaN(Number(val)) && Number(val) >= 0),
      "Package must be a valid non-negative number"
    ),
  packageUnit: z.string().trim().min(1).max(20).default("LPA"),
  packageRaw: z.string().trim().max(60).optional().default(""),
  ctc: z.string().trim().max(80).optional().default(""),
  driveDate: z.string().trim().optional().default(""),
  status: z.enum(DRIVE_STATUSES).default("active"),
  domainMatchMode: z.enum(DOMAIN_MATCH_MODES).default("ANY"),
  requiredDomainIds: z.array(z.string().uuid()).max(50).default([]),
  minCgpa: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (val) => !val || (!Number.isNaN(Number(val)) && Number(val) >= 0 && Number(val) <= 10),
      "Min CGPA must be between 0 and 10"
    ),
  maxArrears: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (val) => !val || (!Number.isNaN(Number(val)) && Number(val) >= 0),
      "Max arrears must be 0 or greater"
    ),
  allowedSections: z.array(z.enum(SECTIONS)).min(1, "Select at least one section").default(["A", "B", "C", "D"]),
  description: z.string().trim().max(1000).optional().default(""),
  initialRounds: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
});

export type RecruitmentDriveInput = z.infer<typeof recruitmentDriveSchema>;

export const recruitmentRoundSchema = z.object({
  name: z.string().trim().min(2, "Round name is required").max(100),
  description: z.string().trim().max(400).optional().default(""),
});

export type RecruitmentRoundInput = z.infer<typeof recruitmentRoundSchema>;

export const roundResultUpdateSchema = z.object({
  driveId: z.string().uuid(),
  applicationIds: z.array(z.string().uuid()).min(1, "Select at least one applicant").max(2000),
  roundId: z.string().uuid("Select a round"),
  result: z.enum(ROUND_RESULTS),
  remarks: z.string().trim().max(500).optional().default(""),
  advanceToNext: z.boolean().default(false),
  eliminateUnselected: z.boolean().default(false),
});

export type RoundResultUpdateInput = z.infer<typeof roundResultUpdateSchema>;

export const roundResultSnapshotSchema = z.object({
  id: z.string().uuid(),
  currentRoundId: z.string().uuid().nullable(),
  currentResult: z.enum(ROUND_RESULTS),
  eliminatedRoundId: z.string().uuid().nullable(),
  eliminatedAt: z.string().nullable(),
  selectedAt: z.string().nullable(),
  remarks: z.string().nullable(),
});

export type RoundResultSnapshot = z.infer<typeof roundResultSnapshotSchema>;

export const undoRoundUpdateSchema = z.object({
  driveId: z.string().uuid(),
  snapshots: z.array(roundResultSnapshotSchema).min(1).max(2000),
});

export type UndoRoundUpdateInput = z.infer<typeof undoRoundUpdateSchema>;

export const addDriveApplicantsSchema = z.object({
  driveId: z.string().uuid(),
  studentIds: z.array(z.string().uuid()).min(1, "Select at least one student").max(2000),
  allowPlaced: z.boolean().default(false),
});

export type AddDriveApplicantsInput = z.infer<typeof addDriveApplicantsSchema>;

export const importDriveStudentRowSchema = z.object({
  rollNo: z.string().trim().min(1, "Roll No is required").max(50),
  studentName: z.string().trim().min(1, "Name is required").max(150),
  dept: z.string().trim().min(1, "Dept is required").max(50),
  section: z.enum(SECTIONS).default("A"),
  collegeMail: z.string().trim().email("Valid College Domain Mail ID is required").max(200),
  personalMail: z.string().trim().email("Valid Personal Mail ID is required").max(200),
  registerNo: z.string().trim().max(50).nullable().optional().default(null),
  gender: z.string().trim().max(30).nullable().optional().default(null),
  dob: z.string().trim().max(30).nullable().optional().default(null),
  tenthPercent: z.number().min(0).max(100).nullable().optional().default(null),
  twelfthPercent: z.number().min(0).max(100).nullable().optional().default(null),
  diplomaPercent: z.number().min(0).max(100).nullable().optional().default(null),
  cgpa: z.number().min(0).max(10).nullable().optional().default(null),
  mobileNo: z.string().trim().max(20).nullable().optional().default(null),
  resumeLink: z.string().trim().max(500).nullable().optional().default(null),
  currentRound: z.string().trim().max(100).nullable().optional().default(null),
  currentResult: z.enum(ROUND_RESULTS).default("PENDING"),
  remarks: z.string().trim().max(500).nullable().optional().default(null),
});

export type ImportDriveStudentRowInput = z.infer<typeof importDriveStudentRowSchema>;

export const importDriveStudentsSchema = z.object({
  driveId: z.string().uuid(),
  rows: z.array(importDriveStudentRowSchema).min(1, "No valid rows to import").max(2000),
});

export type ImportDriveStudentsInput = z.infer<typeof importDriveStudentsSchema>;

export const removeDriveApplicantsSchema = z.object({
  driveId: z.string().uuid(),
  applicationIds: z.array(z.string().uuid()).min(1, "Select at least one applicant").max(2000),
});

export type RemoveDriveApplicantsInput = z.infer<typeof removeDriveApplicantsSchema>;

export const uuidSchema = z.string().uuid();

export function isUuid(value: unknown): value is string {
  return uuidSchema.safeParse(value).success;
}

export const reorderRoundsSchema = z.object({
  driveId: z.string().uuid(),
  roundIds: z.array(z.string().uuid()).min(1).max(50),
});

export const domainFilterSchema = z.object({
  domainIds: z.array(z.string().uuid()).max(50).optional(),
  matchMode: z.enum(DOMAIN_MATCH_MODES).optional(),
  section: z.union([z.enum(SECTIONS), z.literal("ALL")]).optional(),
  minCgpa: z.number().min(0).max(10).optional(),
  maxArrears: z.number().int().min(0).max(50).optional(),
  skills: z.array(z.string().max(60)).max(30).optional(),
  statuses: z.array(z.enum(PLACEMENT_STATUSES)).max(10).optional(),
  search: z.string().max(100).optional(),
});

export type DomainFilterInput = z.infer<typeof domainFilterSchema>;
