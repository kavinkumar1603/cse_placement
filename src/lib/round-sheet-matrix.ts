import type { PlacementStatus, RoundResult, Section } from "@/constants";

/**
 * The workbook's "Company round Sheet": one row per student, one column per
 * company drive, each cell the student's outcome in that drive.
 */

export type MatrixOutcome =
  | "PLACED"
  | "ELIMINATED"
  | "ATTENDED"
  | "ON_HOLD"
  | "ABSENT"
  | "NOT_ATTENDED"
  | "WITHDRAWN";

export interface MatrixDrive {
  id: string;
  title: string;
  companyName: string;
  status: string;
}

export interface MatrixStudent {
  id: string;
  rollNo: string | null;
  registerNo: string;
  name: string;
  section: Section;
  gender: string | null;
  status: PlacementStatus | null;
}

/** [studentIndex, driveIndex, outcome, round] — only for students who took part. */
export type MatrixCell = [number, number, MatrixOutcome, number];

export interface CompanyRoundMatrix {
  drives: MatrixDrive[];
  students: MatrixStudent[];
  cells: MatrixCell[];
}

export const MATRIX_NOT_ELIGIBLE = "Not Eligible";

/** Cell text, worded as in the workbook. */
export function matrixCellLabel(outcome: MatrixOutcome, round: number): string {
  switch (outcome) {
    case "PLACED":
      return "Placed";
    case "ELIMINATED":
      return `Eliminated R${Math.max(1, round)}`;
    case "ATTENDED":
      return "Attended";
    case "ON_HOLD":
      return "On Hold";
    case "ABSENT":
      return "Absent";
    case "NOT_ATTENDED":
      return "Not Attended";
    case "WITHDRAWN":
      return "Withdrawn";
  }
}

export function toMatrixOutcome(
  result: RoundResult,
  remarks: string | null,
  currentRound: number | null,
  eliminatedRound: number | null
): { outcome: MatrixOutcome; round: number } {
  switch (result) {
    case "FINALLY_SELECTED":
      return { outcome: "PLACED", round: 0 };
    case "ELIMINATED":
      return { outcome: "ELIMINATED", round: eliminatedRound ?? currentRound ?? 1 };
    case "ON_HOLD":
      return { outcome: "ON_HOLD", round: currentRound ?? 0 };
    case "WITHDRAWN": {
      const note = remarks?.trim().toLowerCase();
      if (note === "absent") return { outcome: "ABSENT", round: 0 };
      if (note === "not attended") return { outcome: "NOT_ATTENDED", round: 0 };
      return { outcome: "WITHDRAWN", round: 0 };
    }
    default:
      // PENDING / SHORTLISTED / CLEARED: still in the process.
      return { outcome: "ATTENDED", round: currentRound ?? 0 };
  }
}

