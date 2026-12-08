import { z } from "zod";
import {
  DOMAIN_MATCH_MODES,
  DRIVE_STATUSES,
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
  domainIds: z.array(z.string().uuid()),
  skills: z.array(z.string().trim().min(1).max(50)).optional(),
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
  driveDate: z.string().trim().optional().default(""),
  status: z.enum(DRIVE_STATUSES).default("active"),
  domainMatchMode: z.enum(DOMAIN_MATCH_MODES).default("ANY"),
  requiredDomainIds: z.array(z.string().uuid()).default([]),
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
  initialRounds: z.array(z.string().trim().min(1).max(100)).optional(),
});

export type RecruitmentDriveInput = z.infer<typeof recruitmentDriveSchema>;

export const recruitmentRoundSchema = z.object({
  name: z.string().trim().min(2, "Round name is required").max(100),
  description: z.string().trim().max(400).optional().default(""),
});

export type RecruitmentRoundInput = z.infer<typeof recruitmentRoundSchema>;

export const roundResultUpdateSchema = z.object({
  driveId: z.string().uuid(),
  applicationIds: z.array(z.string().uuid()).min(1, "Select at least one applicant"),
  roundId: z.string().uuid("Select a round"),
  result: z.enum(ROUND_RESULTS),
  remarks: z.string().trim().max(500).optional().default(""),
  advanceToNext: z.boolean().default(false),
});

export type RoundResultUpdateInput = z.infer<typeof roundResultUpdateSchema>;

export const addDriveApplicantsSchema = z.object({
  driveId: z.string().uuid(),
  studentIds: z.array(z.string().uuid()).min(1, "Select at least one student"),
  allowPlaced: z.boolean().default(false),
});

export type AddDriveApplicantsInput = z.infer<typeof addDriveApplicantsSchema>;
