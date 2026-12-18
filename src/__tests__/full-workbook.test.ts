import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { parseCgpaSheet } from "@/lib/excel/parsers/cgpa.parser";
import {
  parseCompanyRoundSheet,
  parseRoundSheetCell,
  roundSheetLabel,
} from "@/lib/excel/parsers/company-round-sheet.parser";
import {
  parseJapaneseTrainingSheet,
  parseNonPlacedSheet,
} from "@/lib/excel/parsers/non-placed.parser";
import { parseNotInterestedSheet } from "@/lib/excel/parsers/not-interested.parser";
import { parsePlacedSheet } from "@/lib/excel/parsers/placed.parser";
import { checkStudentIdentities, namesMatch } from "@/lib/excel/identity-check";
import { readExcelWorkbook, type RawSheetData } from "@/lib/excel/read-workbook";
import { confirmImportSchema } from "@/lib/validations/import";

function toArrayBuffer(bytes: Buffer): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function parseAll(buffer: ArrayBuffer) {
  const wb = readExcelWorkbook(buffer, { targetSheet: "ALL" });
  const find = (type: RawSheetData["sheetType"]) => wb.sheets.find((s) => s.sheetType === type);
  const np = find("NON_PLACED");
  const ni = find("NOT_INTERESTED");
  const jt = find("JAPANESE_TRAINING");
  const pl = find("PLACED");
  const cg = find("CGPA");
  const rs = find("COMPANY_ROUND_SHEET");
  return {
    wb,
    nonPlaced: np ? parseNonPlacedSheet(np) : null,
    notInterested: ni ? parseNotInterestedSheet(ni) : null,
    japanese: jt ? parseJapaneseTrainingSheet(jt) : null,
    placed: pl ? parsePlacedSheet(pl) : null,
    cgpa: cg ? parseCgpaSheet(cg) : null,
    roundSheet: rs ? parseCompanyRoundSheet(rs) : null,
  };
}

function confirmPayload(parsed: ReturnType<typeof parseAll>) {
  return JSON.parse(
    JSON.stringify({
      fileName: "workbook.xlsx",
      cgpaSemester: 5,
      conflictStrategy: "overwrite",
      parsedData: {
        nonPlacedRows: parsed.nonPlaced?.validRows ?? [],
        notInterestedRows: parsed.notInterested?.validRows ?? [],
        japaneseTrainingRows: parsed.japanese?.validRows ?? [],
        placedRows: parsed.placed?.validRows ?? [],
        cgpaRows: parsed.cgpa?.validRows ?? [],
        companyRoundSheet: parsed.roundSheet?.data ?? null,
      },
      errors: [
        ...(parsed.nonPlaced?.errors ?? []),
        ...(parsed.roundSheet?.errors ?? []),
      ],
    })
  );
}

describe("Company round Sheet cells", () => {
  it("understands every outcome used in the workbook", () => {
    expect(parseRoundSheetCell("Not Eligible")).toBeNull();
    expect(parseRoundSheetCell("")).toBeNull();
    expect(parseRoundSheetCell("Eliminated R1")).toEqual({ outcome: "ELIMINATED", round: 1 });
    expect(parseRoundSheetCell("eliminated r5")).toEqual({ outcome: "ELIMINATED", round: 5 });
    expect(parseRoundSheetCell("Eliminated in Round 3")).toEqual({ outcome: "ELIMINATED", round: 3 });
    expect(parseRoundSheetCell("Placed")).toEqual({ outcome: "FINALLY_SELECTED", round: 0 });
    expect(parseRoundSheetCell("Attended")).toEqual({ outcome: "ATTENDED", round: 0 });
    expect(parseRoundSheetCell("Absent")).toEqual({ outcome: "ABSENT", round: 0 });
    expect(parseRoundSheetCell("Not Attended")).toEqual({ outcome: "NOT_ATTENDED", round: 0 });
    expect(parseRoundSheetCell("maybe")).toBe("invalid");
    expect(roundSheetLabel("ELIMINATED", 2)).toBe("Eliminated R2");
    expect(roundSheetLabel("FINALLY_SELECTED", 0)).toBe("Placed");
  });
});

describe("Student identity check", () => {
  it("treats spelling variants as the same student", () => {
    expect(namesMatch("SRIRAM N", "SRI RAM N")).toBe(true);
    expect(namesMatch("MANO BHARATHI K", "MANOBHARATHI K")).toBe(true);
    expect(namesMatch("Manish Raghul S J", "MANISH RAGHUL")).toBe(true);
    expect(namesMatch("NAGALASHMI S", "NAGALAKSHMI S")).toBe(true);
    expect(namesMatch("BENY HINN L", "BENNY HINN L")).toBe(true);
    expect(namesMatch("PRANOV S", "PRANAOV S")).toBe(true);
    expect(namesMatch("MALARVIZHI S", "Manish Raghul S J")).toBe(false);
    expect(namesMatch("ARUN K", "TARUN K")).toBe(true);
    expect(namesMatch("SARAVANAN M", "SARAVANAKARTHIEK S")).toBe(false);
  });

  it("never lets one row overwrite a different student", () => {
    const result = checkStudentIdentities({
      rows: [
        { sheetType: "NOT_INTERESTED", sheetName: "NOT_INTERESTED", rowNumber: 7, register_no: "083", roll_no: "23CS083", name: "Manish Raghul S J" },
        { sheetType: "PLACED", sheetName: "PLACED", rowNumber: 73, register_no: "083", roll_no: "23CS080", name: "MALARVIZHI S" },
        { sheetType: "PLACED", sheetName: "PLACED", rowNumber: 74, register_no: "085", roll_no: "23CS080", name: "MANO BHARATHI K" },
        { sheetType: "PLACED", sheetName: "PLACED", rowNumber: 75, register_no: "085", roll_no: "23CS085", name: "MANO BHARATHI K" },
      ],
      rollReferences: [
        { roll_no: "23CS080", name: "MALARVIZHI S", sheetName: "CGPA", rowNumber: 81 },
        { roll_no: "23CS085", name: "MANOBHARATHI K", sheetName: "CGPA", rowNumber: 86 },
      ],
      existing: [{ register_no: "999", roll_no: "23CS999", name: "Existing Student" }],
    });
    expect([...result.skip]).toEqual(["PLACED:73"]);
    expect([...result.clearRoll]).toEqual(["PLACED:74"]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].errorMessage).toContain("belongs to Manish Raghul S J");
  });

  it("protects students already in the portal", () => {
    const result = checkStudentIdentities({
      rows: [{ sheetType: "PLACED", sheetName: "PLACED", rowNumber: 9, register_no: "146", roll_no: null, name: "SARAVANAN M" }],
      rollReferences: [],
      existing: [{ register_no: "146", roll_no: "23CS146", name: "SARAVANAKARTHIEK S" }],
    });
    expect([...result.skip]).toEqual(["PLACED:9"]);
  });
});

describe("Synthetic full workbook (all nine sheets)", () => {
  const title = [["Sri Eshwar College of Engineering"], [], ["Address"], ["Department: CSE"]];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([...title, [], ["Section", "Placed"]]), "STATUS");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["S No", "Company", "Total Offers"]]), "STATISTICS");
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["S No", "Roll No", "Register No", "Student Name", "Section", "Category", "DOB", "10th %", "12th %", "DIPLOMA", "CGPA upto 6th sem", "History Of Arrear", "Hosteller/Dayscholars", "Student Mobile No.", "Alternate Mobile No.", "Official Email Id", "Personal Email Id", "Address"],
      [1, "23CS176", 722823104176, "SUSHANT", "C", "B", "21/11/2002", "PASS", 70, "-", 8.04, null, "HOSTELLER", 8969903662, null, "s@college.edu", "s@gmail.com", "Nepal"],
    ]),
    "Japanese training"
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      [], [], [], [],
      [null, null, "Name of Identified Company ", "Action Initated & Status"],
      [],
      [null, null, "Luxmor AI Technologies", "20 Students have applied "],
      [null, null, "Xecura", "Communication in Progress"],
    ]),
    "Department Initiatives"
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["S.no", "STATUS (Non Placed/Placed/\nNot Interested)", "ROLL NO", "NAME WITH INITIAL AFTER NAME", "DEPT", "GENDER", "Microsoft", "Danfoss", "Danfoss", "Odessa", "Odessa "],
      [1, "Placed", "23CS001", "AADHI", "CSE A", "M", "Not Eligible", "Eliminated R2", "Placed", "Absent", "Not Eligible"],
      [2, "Non Placed", "23CS004", "ADITYA", "CSE A", "M", "Attended", "Not Eligible", "Not Attended", "Not Eligible", "Eliminated R1"],
    ]),
    "Company round Sheet"
  );
  const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const parsed = parseAll(buffer);

  it("skips only the calculated sheets", () => {
    expect(parsed.wb.skippedCalculatedSheets).toEqual(["STATUS", "STATISTICS"]);
    // The portal does not track department initiatives: that sheet is ignored.
    expect(parsed.wb.ignoredSheets).toEqual(["Department Initiatives"]);
  });

  it("imports Japanese training students with their own status and semester", () => {
    expect(parsed.japanese?.errors).toEqual([]);
    expect(parsed.japanese?.validRows).toHaveLength(1);
    expect(parsed.japanese?.validRows[0]).toMatchObject({
      roll_no: "23CS176",
      status: "japanese_training",
      cgpa: 8.04,
      cgpa_semester: 6,
    });
  });

  it("turns the round sheet into one drive per company column", () => {
    const rs = parsed.roundSheet!;
    expect(rs.errors).toEqual([]);
    expect(rs.data.drives.map((d) => d.title)).toEqual([
      "Microsoft",
      "Danfoss",
      "Danfoss (2)",
      "Odessa",
      "Odessa (2)",
    ]);
    expect(rs.data.drives[0].results).toEqual([{ roll_no: "23CS004", outcome: "ATTENDED", round: 0 }]);
    expect(rs.data.drives[1].results).toEqual([{ roll_no: "23CS001", outcome: "ELIMINATED", round: 2 }]);
    expect(rs.data.drives[2].results).toEqual([
      { roll_no: "23CS001", outcome: "FINALLY_SELECTED", round: 0 },
      { roll_no: "23CS004", outcome: "NOT_ATTENDED", round: 0 },
    ]);
    expect(rs.data.students.map((s) => s.roll_no)).toEqual(["23CS001", "23CS004"]);
  });

  it("passes confirm validation", () => {
    const result = confirmImportSchema.safeParse(confirmPayload(parsed));
    expect(result.success, JSON.stringify(result.error?.issues[0])).toBe(true);
  });
});

// The department's real workbook (contains student data, so it is not committed).
const REAL_WORKBOOK = path.join(process.cwd(), "2027 CSE PLACEMENT DETAILS (1).xlsx");

describe.skipIf(!existsSync(REAL_WORKBOOK))("2027 CSE placement workbook", () => {
  const parsed = existsSync(REAL_WORKBOOK)
    ? parseAll(toArrayBuffer(readFileSync(REAL_WORKBOOK)))
    : (null as unknown as ReturnType<typeof parseAll>);

  it("recognises every sheet", () => {
    // The portal does not track department initiatives: that sheet is ignored.
    expect(parsed.wb.ignoredSheets).toEqual(["Department Initiatives"]);
    expect(parsed.wb.skippedCalculatedSheets).toEqual(["STATUS", "STATISTICS"]);
  });

  it("matches the STATUS sheet totals", () => {
    expect(parsed.placed?.validRows).toHaveLength(152);
    expect(parsed.nonPlaced?.validRows).toHaveLength(28);
    expect(parsed.japanese?.validRows).toHaveLength(6);
    expect(parsed.notInterested?.validRows).toHaveLength(21);
    expect(parsed.cgpa?.validRows).toHaveLength(207);
    for (const sheet of [parsed.placed, parsed.nonPlaced, parsed.japanese, parsed.notInterested, parsed.cgpa]) {
      expect(sheet?.errors).toEqual([]);
    }
  });

  it("reads the highest package as 60 LPA, not a monthly stipend", () => {
    const lpa = parsed.placed!.validRows
      .filter((r) => r.package_unit === "LPA" && r.package_amount !== null)
      .map((r) => r.package_amount as number);
    expect(Math.max(...lpa)).toBe(60);
    expect(
      parsed.placed!.validRows.filter((r) => r.package_unit === "INR").length
    ).toBe(0);
  });

  it("flags the register / roll number typos in PLACED", () => {
    const placed = parsed.placed!.validRows;
    const result = checkStudentIdentities({
      rows: [
        ...parsed.nonPlaced!.validRows.map((r) => ({ ...r, sheetType: "NON_PLACED" as const, sheetName: "NON_PLACED" })),
        ...parsed.notInterested!.validRows.map((r) => ({ ...r, sheetType: "NOT_INTERESTED" as const, sheetName: "NOT_INTERESTED" })),
        ...parsed.japanese!.validRows.map((r) => ({ ...r, sheetType: "JAPANESE_TRAINING" as const, sheetName: "Japanese training" })),
        ...placed.map((r) => ({ ...r, sheetType: "PLACED" as const, sheetName: "PLACED" })),
      ],
      rollReferences: parsed.cgpa!.validRows.map((r) => ({
        roll_no: r.roll_no,
        name: r.name,
        sheetName: "CGPA",
        rowNumber: r.rowNumber,
      })),
      existing: [],
    });
    // Row 73 reuses Manish Raghul's register no; row 117 reuses SARAVANAKARTHIEK's.
    expect([...result.skip].sort()).toEqual(["PLACED:117", "PLACED:73"]);
    // Row 74 (MANO BHARATHI K) carries MALARVIZHI S's roll no 23CS080.
    expect([...result.clearRoll]).toEqual(["PLACED:74"]);
  });

  it("reads the whole Company round Sheet with no unknown results", () => {
    const rs = parsed.roundSheet!;
    expect(rs.errors).toEqual([]);
    expect(rs.data.students).toHaveLength(207);
    expect(rs.data.drives).toHaveLength(120);
    const results = rs.data.drives.reduce((n, d) => n + d.results.length, 0);
    // Every non-"Not Eligible" cell in the sheet.
    expect(results).toBe(2102);
  });

  it("passes confirm validation", () => {
    const result = confirmImportSchema.safeParse(confirmPayload(parsed));
    expect(result.success, JSON.stringify(result.error?.issues[0])).toBe(true);
  });
});
