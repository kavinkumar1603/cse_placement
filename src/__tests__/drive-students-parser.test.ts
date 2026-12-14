import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  buildDriveStudentsTemplateBuffer,
  parseDriveStudentsWorkbook,
  toDriveImportRows,
} from "@/lib/excel/parsers/drive-students.parser";
import { importDriveStudentsSchema } from "@/lib/validations/recruitment";

function makeWorkbookBuffer(rows: unknown[][]): ArrayBuffer {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Sheet1");
  return XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

describe("parseDriveStudentsWorkbook", () => {
  it("imports when only the 5 mandatory columns are present and leaves optional fields null", () => {
    const buffer = makeWorkbookBuffer([
      [
        "S NO",
        "ROLL NO",
        "NAME",
        "DEPT",
        "COLLEGE DOMAIN MAIL ID",
        "PERSONAL MAIL ID",
        "Venue",
      ],
      [
        1,
        "24cs001",
        "Aarav Kumar",
        "CSE",
        "aarav@sece.ac.in",
        "aarav.personal@gmail.com",
        "Block A",
      ],
    ]);

    const result = parseDriveStudentsWorkbook(buffer);

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(1);
    expect(result.ignoredColumns).toEqual(["S NO", "Venue"]);
    expect(result.rows[0]).toEqual({
      excelRowNumber: 2,
      rollNo: "24CS001",
      studentName: "Aarav Kumar",
      dept: "CSE",
      section: "A",
      collegeMail: "aarav@sece.ac.in",
      personalMail: "aarav.personal@gmail.com",
      registerNo: null,
      gender: null,
      dob: null,
      tenthPercent: null,
      twelfthPercent: null,
      diplomaPercent: null,
      cgpa: null,
      mobileNo: null,
      resumeLink: null,
      currentRound: null,
      currentResult: "PENDING",
      remarks: null,
    });
  });

  it("extracts all 14 columns including CGPA (UPTO 4TH SEM) and ignores extra columns like Venue", () => {
    const buffer = makeWorkbookBuffer([
      [
        "S NO",
        "ROLL NO",
        "NAME",
        "DEPT",
        "GENDER",
        "Venue",
        "DOB",
        "10TH %",
        "12TH %",
        "DIPLOMA %",
        "CGPA (UPTO 4TH SEM)",
        "COLLEGE DOMAIN MAIL ID",
        "PERSONAL MAIL ID",
        "MOBILE NO",
        "RESUME DRIVE LINK",
      ],
      [
        1,
        "24CS001",
        "Aarav Kumar",
        "CSE-B",
        "Male",
        "Main Hall",
        "14/05/2006",
        94.6,
        92.4,
        "-",
        8.65,
        "aarav@sece.ac.in",
        "aarav.p@gmail.com",
        "9876543210",
        "https://drive.google.com/file/d/abc",
      ],
    ]);

    const result = parseDriveStudentsWorkbook(buffer);

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(1);
    expect(result.ignoredColumns).toEqual(["S NO", "Venue"]);
    expect(result.rows[0]).toEqual({
      excelRowNumber: 2,
      rollNo: "24CS001",
      studentName: "Aarav Kumar",
      dept: "CSE-B",
      section: "B",
      collegeMail: "aarav@sece.ac.in",
      personalMail: "aarav.p@gmail.com",
      registerNo: null,
      gender: "Male",
      dob: "2006-05-14",
      tenthPercent: 94.6,
      twelfthPercent: 92.4,
      diplomaPercent: null,
      cgpa: 8.65,
      mobileNo: "9876543210",
      resumeLink: "https://drive.google.com/file/d/abc",
      currentRound: null,
      currentResult: "PENDING",
      remarks: null,
    });
  });

  it("rejects workbooks missing any mandatory column", () => {
    const buffer = makeWorkbookBuffer([
      ["ROLL NO", "NAME", "DEPT", "COLLEGE DOMAIN MAIL ID"],
      ["24CS001", "Aarav Kumar", "CSE", "aarav@sece.ac.in"],
    ]);

    const result = parseDriveStudentsWorkbook(buffer);

    expect(result.rows).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("PERSONAL MAIL ID");
  });

  it("builds a valid downloadable template buffer", () => {
    const templateBuffer = buildDriveStudentsTemplateBuffer();
    const parsed = parseDriveStudentsWorkbook(templateBuffer);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.rows).toHaveLength(1);
  });
});

describe("importDriveStudentsSchema", () => {
  it("validates a drive import payload with mandatory fields", () => {
    const buffer = makeWorkbookBuffer([
      ["ROLL NO", "NAME", "DEPT", "COLLEGE DOMAIN MAIL ID", "PERSONAL MAIL ID"],
      ["24CS001", "Test Student", "CSE", "test@sece.ac.in", "test.p@gmail.com"],
    ]);
    const parsedExcel = parseDriveStudentsWorkbook(buffer);
    const parsed = importDriveStudentsSchema.safeParse({
      driveId: "11111111-1111-4111-8111-111111111111",
      rows: toDriveImportRows(parsedExcel.rows),
    });

    expect(parsed.success).toBe(true);
  });
});
