import type { ImportRowError } from "@/lib/excel/parsers/types";
import type { ImportableSheetType } from "@/lib/excel/sheet-config";

/**
 * Guards the import against typos that would merge two different students.
 *
 * Students are keyed by register number, so a row that reuses another
 * student's register number would silently overwrite that student (name,
 * status, offers). Likewise CGPA and company-round results are matched by
 * roll number, so a wrong roll number attaches someone else's marks.
 *
 * Both checks compare names loosely (letters only; same first name is
 * enough), so spelling fixes such as "SRIRAM N" / "SRI RAM N" or added
 * initials are still treated as the same person.
 */

export interface IdentityRow {
  sheetType: ImportableSheetType;
  sheetName: string;
  rowNumber: number;
  register_no: string;
  roll_no: string | null;
  name: string;
}

export interface RollReference {
  roll_no: string;
  name: string;
  sheetName: string;
  rowNumber: number;
}

export interface ExistingStudentIdentity {
  register_no: string;
  roll_no: string | null;
  name: string;
}

export interface IdentityCheckResult {
  /** Rows to drop entirely, keyed by rowKey(). */
  skip: Set<string>;
  /** Rows whose roll number must be cleared, keyed by rowKey(). */
  clearRoll: Set<string>;
  errors: ImportRowError[];
}

export function rowKey(sheetType: ImportableSheetType, rowNumber: number): string {
  return `${sheetType}:${rowNumber}`;
}

function lettersOnly(name: string): string {
  return name.toUpperCase().replace(/[^A-Z]/g, "");
}

function firstWord(name: string): string {
  const word = name.toUpperCase().trim().split(/[\s.]+/)[0] ?? "";
  return word.replace(/[^A-Z]/g, "");
}

function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = above;
    }
  }
  return prev[b.length];
}

/**
 * True when two spellings plausibly name the same student: identical letters,
 * or first names within a typo or two ("NAGALASHMI" / "NAGALAKSHMI",
 * "BENY" / "BENNY"). Different first names ("MALARVIZHI" / "MANISH") do not match.
 */
export function namesMatch(a: string, b: string): boolean {
  const la = lettersOnly(a);
  const lb = lettersOnly(b);
  if (!la || !lb || la === lb) return true;
  const fa = firstWord(a);
  const fb = firstWord(b);
  if (!fa || !fb) return false;
  const allowed = Math.min(fa.length, fb.length) >= 6 ? 2 : 1;
  return editDistance(fa, fb) <= allowed;
}

export function checkStudentIdentities(input: {
  /** Student rows in import order (NON_PLACED, NOT_INTERESTED, Japanese training, PLACED). */
  rows: IdentityRow[];
  /** Roll -> name references from the CGPA sheet and the Company round Sheet. */
  rollReferences: RollReference[];
  /** Students already in this batch. */
  existing: ExistingStudentIdentity[];
}): IdentityCheckResult {
  const skip = new Set<string>();
  const clearRoll = new Set<string>();
  const errors: ImportRowError[] = [];

  const registerOwner = new Map<string, { name: string; where: string }>();
  for (const st of input.existing) {
    registerOwner.set(st.register_no, { name: st.name, where: "the portal" });
  }

  const rollOwner = new Map<string, { name: string; where: string }>();
  for (const ref of input.rollReferences) {
    const key = ref.roll_no.trim().toUpperCase();
    if (key && ref.name && !rollOwner.has(key)) {
      rollOwner.set(key, { name: ref.name, where: `${ref.sheetName} row ${ref.rowNumber}` });
    }
  }

  for (const row of input.rows) {
    const key = rowKey(row.sheetType, row.rowNumber);
    const owner = registerOwner.get(row.register_no);
    if (owner && !namesMatch(owner.name, row.name)) {
      skip.add(key);
      errors.push({
        sheetName: row.sheetName,
        sheetType: row.sheetType,
        rowNumber: row.rowNumber,
        identifier: row.register_no,
        errorMessage: `Register No ${row.register_no} belongs to ${owner.name} (${owner.where}), but this row is ${row.name}. Row skipped so ${owner.name} is not overwritten — correct the register number and re-import.`,
        rawData: { register_no: row.register_no, roll_no: row.roll_no, name: row.name },
      });
      continue;
    }
    if (!owner) {
      registerOwner.set(row.register_no, {
        name: row.name,
        where: `${row.sheetName} row ${row.rowNumber}`,
      });
    }

    if (row.roll_no) {
      const roll = rollOwner.get(row.roll_no.trim().toUpperCase());
      if (roll && !namesMatch(roll.name, row.name)) {
        clearRoll.add(key);
        errors.push({
          sheetName: row.sheetName,
          sheetType: row.sheetType,
          rowNumber: row.rowNumber,
          identifier: row.register_no,
          errorMessage: `Roll No ${row.roll_no} is ${roll.name} in ${roll.where}, but this row is ${row.name}. Imported without a roll number so marks and company results are not mixed up — correct the roll number and re-import.`,
          rawData: { register_no: row.register_no, roll_no: row.roll_no, name: row.name },
        });
      }
    }
  }

  return { skip, clearRoll, errors };
}
