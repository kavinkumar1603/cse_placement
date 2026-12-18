import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCgpaSheet } from "@/lib/excel/parsers/cgpa.parser";
import { parseNonPlacedSheet } from "@/lib/excel/parsers/non-placed.parser";
import { parseNotInterestedSheet } from "@/lib/excel/parsers/not-interested.parser";
import { parsePlacedSheet } from "@/lib/excel/parsers/placed.parser";
import type { ImportRowError } from "@/lib/excel/parsers/types";
import { readExcelWorkbook } from "@/lib/excel/read-workbook";
import { confirmImportSchema } from "@/lib/validations/import";

/**
 * The import flow is: preview (server parses the workbook) -> browser holds the
 * parsed rows -> confirm (server strictly re-validates them). Every row the
 * parsers emit for the real sample workbooks must pass that validation, or
 * genuine imports would be rejected.
 */
const SAMPLE_FILES = [
  "01_NON_PLACED.xlsx",
  "02_NOT_INTERESTED.xlsx",
  "03_PLACED.xlsx",
  "04_CGPA.xlsx",
];

function parseFile(fileName: string) {
  const bytes = readFileSync(path.join(process.cwd(), "test-sheets", fileName));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const workbook = readExcelWorkbook(buffer as ArrayBuffer, { targetSheet: "ALL" });

  const parsedData = {
    nonPlacedRows: [] as unknown[],
    notInterestedRows: [] as unknown[],
    placedRows: [] as unknown[],
    cgpaRows: [] as unknown[],
  };
  const errors: ImportRowError[] = [];

  for (const sheet of workbook.sheets) {
    if (sheet.sheetType === "NON_PLACED") {
      const res = parseNonPlacedSheet(sheet);
      parsedData.nonPlacedRows.push(...res.validRows);
      errors.push(...res.errors);
    } else if (sheet.sheetType === "NOT_INTERESTED") {
      const res = parseNotInterestedSheet(sheet);
      parsedData.notInterestedRows.push(...res.validRows);
      errors.push(...res.errors);
    } else if (sheet.sheetType === "PLACED") {
      const res = parsePlacedSheet(sheet);
      parsedData.placedRows.push(...res.validRows);
      errors.push(...res.errors);
    } else if (sheet.sheetType === "CGPA") {
      const res = parseCgpaSheet(sheet);
      parsedData.cgpaRows.push(...res.validRows);
      errors.push(...res.errors);
    }
  }

  return { parsedData, errors };
}

describe("Excel import preview -> confirm round trip", () => {
  for (const fileName of SAMPLE_FILES) {
    it(`accepts every parsed row of ${fileName}`, () => {
      const { parsedData, errors } = parseFile(fileName);
      const rowCount =
        parsedData.nonPlacedRows.length +
        parsedData.notInterestedRows.length +
        parsedData.placedRows.length +
        parsedData.cgpaRows.length;
      expect(rowCount).toBeGreaterThan(0);

      // Simulate the JSON round trip through the browser.
      const payload = JSON.parse(
        JSON.stringify({
          fileName,
          cgpaSemester: 5,
          conflictStrategy: "overwrite",
          parsedData,
          errors,
        })
      );

      const result = confirmImportSchema.safeParse(payload);
      if (!result.success) {
        const issue = result.error.issues[0];
        throw new Error(`${issue.path.join(".")}: ${issue.message}`);
      }
      expect(result.success).toBe(true);
    });
  }
});

describe("Drive students Excel -> server action round trip", () => {
  it("accepts every row parsed from a complete drive students workbook", async () => {
    const XLSX = await import("xlsx");
    const { parseDriveStudentsWorkbook, toDriveImportRows } = await import(
      "@/lib/excel/parsers/drive-students.parser"
    );
    const { importDriveStudentsSchema } = await import("@/lib/validations/recruitment");

    // Note: test-sheets/drive-students-list.xlsx lacks the mandatory DEPT and
    // email columns, so a complete workbook is built here instead.
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Roll No", "Name", "Dept", "Section", "Gender", "DOB", "10th %", "12th %", "CGPA",
        "College Domain Mail ID", "Personal Mail ID", "Mobile No", "Resume Link",
        "Register No", "Current Round", "Current Result", "Remarks"],
      ["28CS011", "Siddharth Demo", "CSE", "A", "M", "15/08/2006", 92.4, "88%", 8.45,
        "siddharth@college.edu", "sid@gmail.com", "+91 98765 43210", "https://drive.example/r1",
        "713528CS011", "Technical Round 1", "Shortlisted", "Good"],
      ["28CS012", "Kavya Demo", "CSE", "B", "F", "", "", "", "7.9",
        "kavya@college.edu", "kavya@gmail.com", "", "", "", "", "", ""],
      ["28CS013", "Arjun Demo", "CSE", "C", "", "2006-01-31", 0.91, "", "",
        "arjun@college.edu", "arjun@gmail.com", "9876543211", "", "", "2", "Finally Selected", ""],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Students");
    const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const parsed = parseDriveStudentsWorkbook(buffer);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(3);

    const payload = JSON.parse(
      JSON.stringify({
        driveId: "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b",
        rows: toDriveImportRows(parsed.rows),
      })
    );
    const result = importDriveStudentsSchema.safeParse(payload);
    if (!result.success) {
      const issue = result.error.issues[0];
      throw new Error(`${issue.path.join(".")}: ${issue.message}`);
    }
    expect(result.success).toBe(true);
  });
});
