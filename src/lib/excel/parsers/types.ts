import type { PlacementStatus, Section } from "@/constants";
import type { ImportableSheetType } from "@/lib/excel/sheet-config";

export interface ImportRowError {
  sheetName: string;
  sheetType: ImportableSheetType;
  rowNumber: number;
  identifier: string;
  errorMessage: string;
  rawData: Record<string, unknown>;
}

export interface ParsedStudentImportRow {
  rowNumber: number;
  register_no: string;
  roll_no: string | null;
  name: string;
  section: Section;
  gender: string | null;
  dob: string | null;
  category: string | null;
  hosteller_dayscholar: string | null;
  mobile_no: string | null;
  alt_mobile_no: string | null;
  official_email: string | null;
  personal_email: string | null;
  address: string | null;
  aspirations: string | null;
  tenth_percent: number | null;
  tenth_board: string | null;
  twelfth_percent: number | null;
  twelfth_board: string | null;
  diploma_percent: number | null;
  cgpa: number | null;
  cgpa_semester: number | null;
  history_of_arrear: number;
  status: PlacementStatus;
}

export interface ParsedPlacedImportRow {
  rowNumber: number;
  register_no: string;
  roll_no: string | null;
  name: string;
  category: string | null;
  section: Section;
  mobile_no: string | null;
  company_name: string;
  internship_duration: string | null;
  start_date: string | null;
  end_date: string | null;
  package_amount: number | null;
  package_unit: string;
  package_raw: string | null;
}

export interface ParsedCgpaImportRow {
  rowNumber: number;
  roll_no: string;
  name: string;
  gender: string | null;
  tenth_percent: number | null;
  twelfth_percent: number | null;
  diploma_percent: number | null;
  cgpa: number | null;
  arrear_status: string | null;
  standing_arrears: number;
}

export interface SheetParseResult<TRow> {
  sheetName: string;
  sheetType: ImportableSheetType;
  totalRows: number;
  validRows: TRow[];
  errors: ImportRowError[];
}

export type RoundSheetOutcome =
  | "ELIMINATED"
  | "FINALLY_SELECTED"
  | "ATTENDED"
  | "ABSENT"
  | "NOT_ATTENDED";

export interface RoundSheetResult {
  roll_no: string;
  outcome: RoundSheetOutcome;
  /** Elimination round (1-based); 0 when not applicable. */
  round: number;
}

export interface RoundSheetDrive {
  /** Column header, trimmed; repeated headers get " (2)", " (3)"… */
  title: string;
  results: RoundSheetResult[];
}

export interface RoundSheetStudent {
  roll_no: string;
  name: string;
  rowNumber: number;
}

export interface ParsedCompanyRoundSheet {
  drives: RoundSheetDrive[];
  students: RoundSheetStudent[];
}
