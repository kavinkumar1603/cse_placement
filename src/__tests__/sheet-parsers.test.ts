import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { parseCgpaSheet } from "@/lib/excel/parsers/cgpa.parser";
import { parseNonPlacedSheet } from "@/lib/excel/parsers/non-placed.parser";
import { parseNotInterestedSheet } from "@/lib/excel/parsers/not-interested.parser";
import { parsePlacedSheet } from "@/lib/excel/parsers/placed.parser";
import { readExcelWorkbook } from "@/lib/excel/read-workbook";

function buildFixtureWorkbookBuffer(): ArrayBuffer {
  const wb = XLSX.utils.book_new();

  // STATUS (calculated - should be skipped)
  const statusWs = XLSX.utils.aoa_to_sheet([
    ["College Title"],
    [],
    [],
    [],
    [],
    ["Section", "Placed", "Non Placed", "Interested", "Not Interested", "Total Strength"],
    ["A", 0, 0, 0, 0, 0],
  ]);
  XLSX.utils.book_append_sheet(wb, statusWs, "STATUS");

  // Master DB (must NOT be supported)
  const masterWs = XLSX.utils.aoa_to_sheet([["Reg", "Name"], ["1", "Ignore"]]);
  XLSX.utils.book_append_sheet(wb, masterWs, "Master DB");

  // NON_PLACED (header row 5)
  const nonPlacedWs = XLSX.utils.aoa_to_sheet([
    ["SRI ESHWAR COLLEGE OF ENGINEERING"],
    ["DEPT OF CSE"],
    [],
    [],
    [
      "S No",
      "Roll No",
      "Register No",
      "Student Name",
      "Section",
      "Category",
      "DOB",
      "10th %",
      "10th Board of Study",
      "12th %",
      "12th Board of Study",
      "DIPLOMA",
      "CGPA upto 5th sem",
      "History Of Arrear(Count)",
      "Hosteller/Dayscholars",
      "Student Mobile No.",
      "Alternate Mobile No. (optional)",
      "Official Email Id",
      "Personal Email Id",
      "Address",
      "Interested (Y/N)",
    ],
    [
      1,
      "24CS001",
      "713524CS001",
      "Demo Student One",
      "A",
      "BC",
      "15/06/2006",
      91.2,
      "State",
      88.5,
      "State",
      "",
      8.4,
      0,
      "Hosteller",
      "9876543210",
      "",
      "demo1@sece.ac.in",
      "demo1@example.com",
      "Coimbatore",
      "Y",
    ],
    [
      2,
      "24CS002",
      "",
      "Invalid Missing Reg",
      "Z",
      "OC",
      "bad-date",
      120,
      "CBSE",
      80,
      "CBSE",
      "",
      11.5,
      0,
      "Dayscholar",
      "123",
      "",
      "bad-email",
      "",
      "",
      "N",
    ],
  ]);
  XLSX.utils.book_append_sheet(wb, nonPlacedWs, "NONPLACED");

  // NOT_INTRESTED spelling variant (header row 5)
  const notIntWs = XLSX.utils.aoa_to_sheet([
    ["Title"],
    [],
    [],
    [],
    [
      "S No",
      "Class",
      "Roll No",
      "Register No",
      "Student Name",
      "Aspirations",
      "DOB",
      "10th %",
      "12th %",
      "DIPLOMA",
      "CGPA upto 4th sem",
      "History Of Arrear",
      "Student Mobile No.",
      "Alternate Mobile No.",
      "Email Id",
      "Address",
    ],
    [
      1,
      "CSE B",
      "24CS003",
      "713524CS003",
      "Demo Higher Studies",
      "MS in CS",
      "20/04/2006",
      89,
      85,
      "",
      8.1,
      0,
      "9876500001",
      "",
      "demo3@sece.ac.in",
      "Salem",
    ],
  ]);
  XLSX.utils.book_append_sheet(wb, notIntWs, "NOT_INTRESTED");

  // PLACED (header row 5)
  const placedWs = XLSX.utils.aoa_to_sheet([
    ["Title"],
    [],
    [],
    [],
    [
      "S.No",
      "Roll No",
      "Register No",
      "Student Name",
      "Category",
      "Section",
      "Mobile Number",
      "Company Name",
      "Internship duration",
      "Starting on",
      "Ending date",
      "Package",
    ],
    [
      1,
      "24CS004",
      "713524CS004",
      "Demo Placed",
      "OC",
      "C",
      "9876500002",
      "Acme Cloud Systems",
      "6 Months",
      "01/01/2028",
      "30/06/2028",
      "6.5 LPA",
    ],
  ]);
  XLSX.utils.book_append_sheet(wb, placedWs, "PLACED");

  // CGPA (header row 1, numeric 0.1 and 0.12 headers and fraction values)
  const cgpaWs = XLSX.utils.aoa_to_sheet([
    [
      "S.No",
      "Roll No",
      "Name",
      "Gender",
      0.1,
      0.12,
      "Diploma",
      "CGPA",
      "Arrear Status",
      "No of Standing arrears",
    ],
    [1, "24CS001", "Demo Student One", "Female", 0.912, 0.885, "", 8.65, "No Arrear", 0],
  ]);
  XLSX.utils.book_append_sheet(wb, cgpaWs, "CGPA");

  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return buf;
}

describe("Excel workbook reader and sheet parsers", () => {
  it("skips STATUS and ignores Master DB while matching spelling variants", () => {
    const buffer = buildFixtureWorkbookBuffer();
    const result = readExcelWorkbook(buffer);

    expect(result.skippedCalculatedSheets).toContain("STATUS");
    expect(result.ignoredSheets).toContain("Master DB");
    expect(result.sheets.map((s) => s.sheetType)).toEqual([
      "NON_PLACED",
      "NOT_INTERESTED",
      "PLACED",
      "CGPA",
    ]);

    const nonPlaced = parseNonPlacedSheet(
      result.sheets.find((s) => s.sheetType === "NON_PLACED")!
    );
    expect(nonPlaced.validRows).toHaveLength(1);
    expect(nonPlaced.validRows[0]?.status).toBe("interested");
    expect(nonPlaced.errors).toHaveLength(1);
    expect(nonPlaced.errors[0]?.rowNumber).toBe(7);

    const notInterested = parseNotInterestedSheet(
      result.sheets.find((s) => s.sheetType === "NOT_INTERESTED")!
    );
    expect(notInterested.validRows).toHaveLength(1);
    expect(notInterested.validRows[0]?.section).toBe("B");
    expect(notInterested.validRows[0]?.status).toBe("not_interested");

    const placed = parsePlacedSheet(
      result.sheets.find((s) => s.sheetType === "PLACED")!
    );
    expect(placed.validRows).toHaveLength(1);
    expect(placed.validRows[0]?.package_amount).toBe(6.5);
    expect(placed.validRows[0]?.package_unit).toBe("LPA");

    const cgpa = parseCgpaSheet(result.sheets.find((s) => s.sheetType === "CGPA")!);
    expect(cgpa.validRows).toHaveLength(1);
    expect(cgpa.validRows[0]?.tenth_percent).toBe(91.2);
    expect(cgpa.validRows[0]?.twelfth_percent).toBe(88.5);
    expect(cgpa.validRows[0]?.cgpa).toBe(8.65);
  });
});
