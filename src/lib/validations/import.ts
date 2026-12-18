import { z } from "zod";
import { PLACEMENT_STATUSES, SECTIONS } from "@/constants";
import {
  MAX_DRIVE_TITLE_LENGTH,
  MAX_ROUND_SHEET_COMPANIES,
} from "@/lib/excel/parsers/company-round-sheet.parser";
import {
  IMPORTABLE_SHEET_TYPES,
  MAX_EXCEL_ROWS_PER_SHEET,
  MAX_EXCEL_TOTAL_ROWS,
} from "@/lib/excel/sheet-config";

/**
 * Strict server-side schemas for the import confirmation payload.
 *
 * The preview endpoint parses the workbook and returns the parsed rows to the
 * browser, which echoes them back on confirm. Because that round-trip passes
 * through the client, the rows must be re-validated here with the same bounds
 * the sheet parsers enforce, instead of being forwarded to the import RPCs as
 * arbitrary JSON.
 */

const text = (max: number) => z.string().trim().max(max);
const nullableText = (max: number) => text(max).nullable();
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Dates must be in YYYY-MM-DD format")
  .nullable();
const percent = z.number().min(0).max(100).nullable();
const rowNumber = z.number().int().min(1).max(1_000_000);

export const parsedStudentImportRowSchema = z.object({
  rowNumber,
  register_no: text(60).min(1),
  roll_no: nullableText(60),
  name: text(200).min(1),
  section: z.enum(SECTIONS),
  gender: nullableText(100),
  dob: isoDate,
  category: nullableText(100),
  hosteller_dayscholar: nullableText(100),
  mobile_no: nullableText(30),
  alt_mobile_no: nullableText(30),
  official_email: nullableText(254),
  personal_email: nullableText(254),
  address: nullableText(1000),
  aspirations: nullableText(500),
  tenth_percent: percent,
  tenth_board: nullableText(150),
  twelfth_percent: percent,
  twelfth_board: nullableText(150),
  diploma_percent: percent,
  cgpa: z.number().min(0).max(10).nullable(),
  cgpa_semester: z.number().int().min(1).max(8).nullable(),
  history_of_arrear: z.number().int().min(0).max(1000),
  status: z.enum(PLACEMENT_STATUSES),
});

export const parsedPlacedImportRowSchema = z.object({
  rowNumber,
  register_no: text(60).min(1),
  roll_no: nullableText(60),
  name: text(200).min(1),
  category: nullableText(100),
  section: z.enum(SECTIONS),
  mobile_no: nullableText(30),
  company_name: text(200).min(1),
  internship_duration: nullableText(150),
  start_date: isoDate,
  end_date: isoDate,
  package_amount: z.number().min(0).max(100_000_000).nullable(),
  package_unit: text(20).min(1),
  package_raw: nullableText(300),
});

export const parsedCgpaImportRowSchema = z.object({
  rowNumber,
  roll_no: text(60).min(1),
  name: text(200),
  gender: nullableText(100),
  tenth_percent: percent,
  twelfth_percent: percent,
  diploma_percent: percent,
  cgpa: z.number().min(0).max(10).nullable(),
  arrear_status: nullableText(100),
  standing_arrears: z.number().int().min(0).max(1000),
});

/** Every cell of a full round sheet: students x companies. */
const MAX_ROUND_SHEET_RESULTS = MAX_EXCEL_ROWS_PER_SHEET * 50;

export const parsedCompanyRoundSheetSchema = z
  .object({
    drives: z
      .array(
        z.object({
          title: text(MAX_DRIVE_TITLE_LENGTH).min(1),
          results: z
            .array(
              z.object({
                roll_no: text(60).min(1),
                outcome: z.enum([
                  "ELIMINATED",
                  "FINALLY_SELECTED",
                  "ATTENDED",
                  "ABSENT",
                  "NOT_ATTENDED",
                ]),
                round: z.number().int().min(0).max(20),
              })
            )
            .max(MAX_EXCEL_ROWS_PER_SHEET),
        })
      )
      .max(MAX_ROUND_SHEET_COMPANIES),
    students: z
      .array(z.object({ roll_no: text(60).min(1), name: text(200), rowNumber }))
      .max(MAX_EXCEL_ROWS_PER_SHEET),
  })
  .refine(
    (sheet) => sheet.drives.reduce((n, d) => n + d.results.length, 0) <= MAX_ROUND_SHEET_RESULTS,
    { message: `The Company round Sheet may contain at most ${MAX_ROUND_SHEET_RESULTS} results.` }
  );

const importRowErrorSchema = z.object({
  sheetName: text(200),
  sheetType: z.enum(IMPORTABLE_SHEET_TYPES),
  rowNumber,
  identifier: text(300),
  errorMessage: text(1000),
  rawData: z.record(z.string(), z.unknown()),
});

const rows = <T extends z.ZodTypeAny>(schema: T) => z.array(schema).max(MAX_EXCEL_ROWS_PER_SHEET);

export const confirmImportSchema = z
  .object({
    fileName: text(255).min(1),
    cgpaSemester: z.number().int().min(1).max(8),
    conflictStrategy: z.enum(["overwrite", "keep_existing"]).default("overwrite"),
    statusResolutions: z
      .record(z.string().max(40), z.enum(["overwrite", "keep_existing"]))
      .optional(),
    parsedData: z.object({
      nonPlacedRows: rows(parsedStudentImportRowSchema),
      notInterestedRows: rows(parsedStudentImportRowSchema),
      japaneseTrainingRows: rows(parsedStudentImportRowSchema).default([]),
      placedRows: rows(parsedPlacedImportRowSchema),
      cgpaRows: rows(parsedCgpaImportRowSchema),
      companyRoundSheet: parsedCompanyRoundSheetSchema.nullable().default(null),
    }),
    errors: z.array(importRowErrorSchema).max(MAX_EXCEL_TOTAL_ROWS),
  })
  .refine(
    (payload) =>
      payload.parsedData.nonPlacedRows.length +
        payload.parsedData.notInterestedRows.length +
        payload.parsedData.japaneseTrainingRows.length +
        payload.parsedData.placedRows.length +
        payload.parsedData.cgpaRows.length +
        (payload.parsedData.companyRoundSheet?.students.length ?? 0) <=
      MAX_EXCEL_TOTAL_ROWS,
    { message: `An import may contain at most ${MAX_EXCEL_TOTAL_ROWS} rows.` }
  );

export type ConfirmImportInput = z.infer<typeof confirmImportSchema>;
