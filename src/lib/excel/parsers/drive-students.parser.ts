import * as XLSX from "xlsx";
import { ROUND_RESULTS, type RoundResult, type Section } from "@/constants";
import {
  normalizeDate,
  normalizeMobile,
  normalizePercentage,
  normalizeSection,
  normalizeText,
} from "@/lib/excel/normalizers";
import { isValidEmail, normalizeEmail } from "@/lib/excel/parsers/helpers";

export type DriveStudentColumnKey =
  | "rollNo"
  | "studentName"
  | "dept"
  | "section"
  | "gender"
  | "dob"
  | "tenthPercent"
  | "twelfthPercent"
  | "diplomaPercent"
  | "cgpa"
  | "collegeMail"
  | "personalMail"
  | "mobileNo"
  | "resumeLink"
  | "registerNo"
  | "currentRound"
  | "currentResult"
  | "remarks";

export interface ParsedDriveStudentRow {
  excelRowNumber: number;
  rollNo: string;
  studentName: string;
  dept: string;
  section: Section;
  collegeMail: string;
  personalMail: string;
  registerNo: string | null;
  gender: string | null;
  dob: string | null;
  tenthPercent: number | null;
  twelfthPercent: number | null;
  diplomaPercent: number | null;
  cgpa: number | null;
  mobileNo: string | null;
  resumeLink: string | null;
  currentRound: string | null;
  currentResult: RoundResult;
  remarks: string | null;
}

export interface DriveStudentsParseError {
  excelRowNumber: number;
  message: string;
}

export interface DriveStudentsParseResult {
  sheetName: string;
  rows: ParsedDriveStudentRow[];
  matchedColumns: string[];
  ignoredColumns: string[];
  errors: DriveStudentsParseError[];
}

const COLUMN_ALIASES: Record<DriveStudentColumnKey, string[]> = {
  rollNo: ["roll no", "roll number", "rollno", "roll. no"],
  studentName: ["name", "student", "student name", "candidate", "candidate name"],
  dept: ["dept", "department", "branch"],
  section: ["sec", "section"],
  gender: ["gender", "sex"],
  dob: ["dob", "date of birth", "birth date"],
  tenthPercent: ["10th %", "10th", "10th percent", "10th percentage", "sslc %", "sslc"],
  twelfthPercent: ["12th %", "12th", "12th percent", "12th percentage", "hsc %", "hsc"],
  diplomaPercent: ["diploma %", "diploma", "diploma percent", "diploma percentage"],
  cgpa: ["cgpa", "current cgpa", "overall cgpa", "cgpa upto 4th sem", "cgpa (upto 4th sem)"],
  collegeMail: [
    "college domain mail id",
    "college domain mail",
    "college mail id",
    "college mail",
    "college email",
    "official email",
    "official email id",
    "official mail",
    "domain mail id",
  ],
  personalMail: [
    "personal mail id",
    "personal mail",
    "personal email",
    "personal email id",
  ],
  mobileNo: ["mobile no", "mobile", "mobile number", "phone", "phone no", "contact no"],
  resumeLink: ["resume drive link", "resume link", "resume", "drive link"],
  registerNo: [
    "register no",
    "reg no",
    "reg. no",
    "register number",
    "registration no",
    "regno",
    "reg number",
  ],
  currentRound: ["current round", "round", "round name"],
  currentResult: ["current result", "result", "round result", "status"],
  remarks: ["remarks", "remark", "note", "notes", "comments"],
};

const RESULT_ALIASES: Record<string, RoundResult> = {
  pending: "PENDING",
  applied: "PENDING",
  shortlisted: "SHORTLISTED",
  shortlist: "SHORTLISTED",
  cleared: "CLEARED",
  passed: "CLEARED",
  pass: "CLEARED",
  eliminated: "ELIMINATED",
  rejected: "ELIMINATED",
  failed: "ELIMINATED",
  fail: "ELIMINATED",
  "on hold": "ON_HOLD",
  on_hold: "ON_HOLD",
  hold: "ON_HOLD",
  withdrawn: "WITHDRAWN",
  withdraw: "WITHDRAWN",
  "finally selected": "FINALLY_SELECTED",
  finally_selected: "FINALLY_SELECTED",
  "final selected": "FINALLY_SELECTED",
  selected: "FINALLY_SELECTED",
  placed: "FINALLY_SELECTED",
};

function normalizeHeader(value: unknown): string {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchHeaderKey(headerText: string): DriveStudentColumnKey | null {
  if (!headerText) return null;
  for (const [key, aliases] of Object.entries(COLUMN_ALIASES) as Array<
    [DriveStudentColumnKey, string[]]
  >) {
    if (aliases.includes(headerText)) {
      return key;
    }
  }
  // Handle headers like "CGPA (UPTO 4TH SEM)" or "CGPA (UPTO 6TH SEM)"
  if (headerText.startsWith("cgpa")) {
    return "cgpa";
  }
  return null;
}

function parseCgpaValue(raw: unknown): { value: number | null; valid: boolean } {
  const text = normalizeText(raw);
  const lower = text.toLowerCase();
  if (!text || text === "-" || lower === "na" || lower === "n/a" || lower === "—") {
    return { value: null, valid: true };
  }
  const num = Number(text);
  if (!Number.isFinite(num) || num < 0 || num > 10) {
    return { value: null, valid: false };
  }
  return { value: Math.round(num * 100) / 100, valid: true };
}

function parseRoundResultValue(raw: unknown): { value: RoundResult; valid: boolean } {
  const text = normalizeText(raw);
  if (!text || text === "-" || text === "—") {
    return { value: "PENDING", valid: true };
  }
  const upper = text.toUpperCase().replace(/\s+/g, "_");
  if ((ROUND_RESULTS as readonly string[]).includes(upper)) {
    return { value: upper as RoundResult, valid: true };
  }
  const lower = text.toLowerCase().replace(/\s+/g, " ");
  const mapped = RESULT_ALIASES[lower];
  if (mapped) {
    return { value: mapped, valid: true };
  }
  return { value: "PENDING", valid: false };
}

function isRowBlank(cells: unknown[]): boolean {
  return cells.every((c) => c === null || c === undefined || String(c).trim() === "");
}

function parseOptionalText(raw: unknown): string | null {
  const text = normalizeText(raw);
  if (!text || text === "-" || text === "—" || text.toLowerCase() === "na" || text.toLowerCase() === "n/a") {
    return null;
  }
  return text;
}

/**
 * Parses an uploaded Excel/CSV workbook for adding students to a recruitment drive.
 * Mandatory columns: Roll No, Name, Dept, College Domain Mail ID, Personal Mail ID.
 * Optional columns: Gender, DOB, 10th %, 12th %, Diploma %, CGPA, Mobile No,
 * Resume Drive Link, Register No, Sec, Current Round, Current Result, Remarks.
 * Extra columns (e.g., S NO, Venue) are ignored.
 */
export function parseDriveStudentsWorkbook(buffer: ArrayBuffer): DriveStudentsParseResult {
  const workbook = XLSX.read(buffer, {
    type: "array",
    cellDates: true,
    cellNF: false,
    cellText: false,
  });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return {
      sheetName: "",
      rows: [],
      matchedColumns: [],
      ignoredColumns: [],
      errors: [{ excelRowNumber: 0, message: "Workbook contains no sheets." }],
    };
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: null,
    blankrows: true,
  });

  // Scan the first 10 rows to locate the header row
  let headerRowIndex = -1;
  let columnMap: Partial<Record<DriveStudentColumnKey, number>> = {};
  let bestMatchCount = 0;

  const scanLimit = Math.min(matrix.length, 10);
  for (let r = 0; r < scanLimit; r++) {
    const row = matrix[r] ?? [];
    const candidateMap: Partial<Record<DriveStudentColumnKey, number>> = {};
    let matchCount = 0;

    row.forEach((cell, colIdx) => {
      const normalized = normalizeHeader(cell);
      const key = matchHeaderKey(normalized);
      if (key && candidateMap[key] === undefined) {
        candidateMap[key] = colIdx;
        matchCount++;
      }
    });

    if (
      matchCount > bestMatchCount &&
      (candidateMap.rollNo !== undefined ||
        candidateMap.studentName !== undefined ||
        candidateMap.collegeMail !== undefined)
    ) {
      bestMatchCount = matchCount;
      headerRowIndex = r;
      columnMap = candidateMap;
    }
  }

  const missingHeaders: string[] = [];
  if (columnMap.rollNo === undefined) missingHeaders.push("ROLL NO");
  if (columnMap.studentName === undefined) missingHeaders.push("NAME");
  if (columnMap.dept === undefined) missingHeaders.push("DEPT");
  if (columnMap.collegeMail === undefined) missingHeaders.push("COLLEGE DOMAIN MAIL ID");
  if (columnMap.personalMail === undefined) missingHeaders.push("PERSONAL MAIL ID");

  if (headerRowIndex === -1 || missingHeaders.length > 0) {
    return {
      sheetName: firstSheetName,
      rows: [],
      matchedColumns: [],
      ignoredColumns: [],
      errors: [
        {
          excelRowNumber: headerRowIndex === -1 ? 1 : headerRowIndex + 1,
          message: `Missing mandatory column(s): ${missingHeaders.join(", ")}. Required: ROLL NO, NAME, DEPT, COLLEGE DOMAIN MAIL ID, PERSONAL MAIL ID.`,
        },
      ],
    };
  }

  const headerRow = matrix[headerRowIndex] ?? [];
  const matchedColumns: string[] = [];
  const ignoredColumns: string[] = [];

  headerRow.forEach((cell) => {
    const label = normalizeText(cell);
    if (!label) return;
    if (matchHeaderKey(normalizeHeader(cell))) {
      matchedColumns.push(label);
    } else {
      ignoredColumns.push(label);
    }
  });

  const rows: ParsedDriveStudentRow[] = [];
  const errors: DriveStudentsParseError[] = [];

  for (let r = headerRowIndex + 1; r < matrix.length; r++) {
    const cells = matrix[r] ?? [];
    if (isRowBlank(cells)) continue;

    const excelRowNumber = r + 1;
    const rollNo =
      columnMap.rollNo !== undefined
        ? normalizeText(cells[columnMap.rollNo]).toUpperCase()
        : "";
    const studentName =
      columnMap.studentName !== undefined ? normalizeText(cells[columnMap.studentName]) : "";
    const dept =
      columnMap.dept !== undefined ? normalizeText(cells[columnMap.dept]) : "";
    const collegeMail =
      columnMap.collegeMail !== undefined
        ? normalizeEmail(cells[columnMap.collegeMail]) ?? ""
        : "";
    const personalMail =
      columnMap.personalMail !== undefined
        ? normalizeEmail(cells[columnMap.personalMail]) ?? ""
        : "";

    if (!rollNo) {
      errors.push({ excelRowNumber, message: `Missing ROLL NO${studentName ? ` for ${studentName}` : ""}.` });
      continue;
    }
    if (!studentName) {
      errors.push({ excelRowNumber, message: `Missing NAME for ${rollNo}.` });
      continue;
    }
    if (!dept) {
      errors.push({ excelRowNumber, message: `Missing DEPT for ${rollNo}.` });
      continue;
    }
    if (!collegeMail || !isValidEmail(collegeMail)) {
      errors.push({
        excelRowNumber,
        message: `Missing or invalid COLLEGE DOMAIN MAIL ID "${collegeMail}" for ${rollNo}.`,
      });
      continue;
    }
    if (!personalMail || !isValidEmail(personalMail)) {
      errors.push({
        excelRowNumber,
        message: `Missing or invalid PERSONAL MAIL ID "${personalMail}" for ${rollNo}.`,
      });
      continue;
    }

    let section: Section = "A";
    if (columnMap.section !== undefined) {
      const rawSec = parseOptionalText(cells[columnMap.section]);
      if (rawSec) {
        const normalizedSec = normalizeSection(rawSec);
        if (!normalizedSec) {
          errors.push({
            excelRowNumber,
            message: `Invalid Section "${rawSec}" for ${rollNo}. Expected A, B, C, or D.`,
          });
          continue;
        }
        section = normalizedSec;
      }
    } else {
      const fromDept = normalizeSection(dept);
      if (fromDept) section = fromDept;
    }

    const rawReg =
      columnMap.registerNo !== undefined ? parseOptionalText(cells[columnMap.registerNo]) : null;
    const registerNo = rawReg ? rawReg.toUpperCase() : null;

    const gender = columnMap.gender !== undefined ? parseOptionalText(cells[columnMap.gender]) : null;

    let dob: string | null = null;
    if (columnMap.dob !== undefined) {
      const dobRes = normalizeDate(cells[columnMap.dob]);
      if (!dobRes.valid) {
        errors.push({
          excelRowNumber,
          message: `Invalid DOB "${normalizeText(cells[columnMap.dob])}" for ${rollNo}.`,
        });
        continue;
      }
      dob = dobRes.value;
    }

    let tenthPercent: number | null = null;
    if (columnMap.tenthPercent !== undefined) {
      const raw10 = normalizeText(cells[columnMap.tenthPercent]).toLowerCase();
      if (raw10 === "all pass" || raw10 === "allpass") {
        tenthPercent = null;
      } else {
        const res10 = normalizePercentage(cells[columnMap.tenthPercent]);
        if (!res10.valid) {
          errors.push({
            excelRowNumber,
            message: `Invalid 10TH % "${normalizeText(cells[columnMap.tenthPercent])}" for ${rollNo}.`,
          });
          continue;
        }
        tenthPercent = res10.value;
      }
    }

    let twelfthPercent: number | null = null;
    if (columnMap.twelfthPercent !== undefined) {
      const res12 = normalizePercentage(cells[columnMap.twelfthPercent]);
      if (!res12.valid) {
        errors.push({
          excelRowNumber,
          message: `Invalid 12TH % "${normalizeText(cells[columnMap.twelfthPercent])}" for ${rollNo}.`,
        });
        continue;
      }
      twelfthPercent = res12.value;
    }

    let diplomaPercent: number | null = null;
    if (columnMap.diplomaPercent !== undefined) {
      const resDip = normalizePercentage(cells[columnMap.diplomaPercent]);
      if (!resDip.valid) {
        errors.push({
          excelRowNumber,
          message: `Invalid DIPLOMA % "${normalizeText(cells[columnMap.diplomaPercent])}" for ${rollNo}.`,
        });
        continue;
      }
      diplomaPercent = resDip.value;
    }

    let cgpa: number | null = null;
    if (columnMap.cgpa !== undefined) {
      const cgpaRes = parseCgpaValue(cells[columnMap.cgpa]);
      if (!cgpaRes.valid) {
        errors.push({
          excelRowNumber,
          message: `Invalid CGPA "${normalizeText(cells[columnMap.cgpa])}" for ${rollNo}. Must be between 0 and 10.`,
        });
        continue;
      }
      cgpa = cgpaRes.value;
    }

    let mobileNo: string | null = null;
    if (columnMap.mobileNo !== undefined) {
      const mobRes = normalizeMobile(cells[columnMap.mobileNo]);
      if (!mobRes.valid) {
        errors.push({
          excelRowNumber,
          message: `Invalid MOBILE NO "${normalizeText(cells[columnMap.mobileNo])}" for ${rollNo}.`,
        });
        continue;
      }
      mobileNo = mobRes.value;
    }

    const resumeLink =
      columnMap.resumeLink !== undefined ? parseOptionalText(cells[columnMap.resumeLink]) : null;
    const currentRound =
      columnMap.currentRound !== undefined ? parseOptionalText(cells[columnMap.currentRound]) : null;

    let currentResult: RoundResult = "PENDING";
    if (columnMap.currentResult !== undefined) {
      const resParsed = parseRoundResultValue(cells[columnMap.currentResult]);
      if (!resParsed.valid) {
        errors.push({
          excelRowNumber,
          message: `Invalid Current Result "${normalizeText(cells[columnMap.currentResult])}" for ${rollNo}.`,
        });
        continue;
      }
      currentResult = resParsed.value;
    }

    const remarks =
      columnMap.remarks !== undefined ? parseOptionalText(cells[columnMap.remarks]) : null;

    rows.push({
      excelRowNumber,
      rollNo,
      studentName,
      dept,
      section,
      collegeMail: collegeMail.toLowerCase(),
      personalMail: personalMail.toLowerCase(),
      registerNo,
      gender,
      dob,
      tenthPercent,
      twelfthPercent,
      diplomaPercent,
      cgpa,
      mobileNo,
      resumeLink,
      currentRound,
      currentResult,
      remarks,
    });
  }

  return {
    sheetName: firstSheetName,
    rows,
    matchedColumns,
    ignoredColumns,
    errors,
  };
}

/**
 * Builds a clean .xlsx template buffer containing all supported drive import columns.
 */
export function buildDriveStudentsTemplateBuffer(): ArrayBuffer {
  const headers = [
    "S NO",
    "ROLL NO",
    "NAME",
    "DEPT",
    "GENDER",
    "DOB",
    "10TH %",
    "12TH %",
    "DIPLOMA %",
    "CGPA",
    "COLLEGE DOMAIN MAIL ID",
    "PERSONAL MAIL ID",
    "MOBILE NO",
    "RESUME DRIVE LINK",
  ];
  const sampleRow = [
    1,
    "24CS001",
    "Aarav Kumar",
    "CSE",
    "Male",
    "2006-05-14",
    94.6,
    92.4,
    "",
    8.45,
    "aarav.24cs001@sece.ac.in",
    "aarav.personal@gmail.com",
    "9876543210",
    "https://drive.google.com/file/d/example",
  ];
  const worksheet = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Drive Students");
  const out = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return out;
}

export function toDriveImportRows(rows: ParsedDriveStudentRow[]) {
  return rows.map((r) => ({
    rollNo: r.rollNo,
    studentName: r.studentName,
    dept: r.dept,
    section: r.section,
    collegeMail: r.collegeMail,
    personalMail: r.personalMail,
    registerNo: r.registerNo,
    gender: r.gender,
    dob: r.dob,
    tenthPercent: r.tenthPercent,
    twelfthPercent: r.twelfthPercent,
    diplomaPercent: r.diplomaPercent,
    cgpa: r.cgpa,
    mobileNo: r.mobileNo,
    resumeLink: r.resumeLink,
    currentRound: r.currentRound,
    currentResult: r.currentResult,
    remarks: r.remarks,
  }));
}
