export const MAX_EXCEL_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EXCEL_ROWS_PER_SHEET = 2000;
export const MAX_EXCEL_TOTAL_ROWS = 5000;

export type ImportableSheetType = "NON_PLACED" | "NOT_INTERESTED" | "PLACED" | "CGPA";
export type KnownSheetType = ImportableSheetType | "STATUS" | "STATISTICS";

export const IMPORT_SHEET_ORDER: readonly ImportableSheetType[] = [
  "NON_PLACED",
  "NOT_INTERESTED",
  "PLACED",
  "CGPA",
];

export interface SheetConfig {
  type: KnownSheetType;
  headerRow: number; // 1-based Excel row number
  importable: boolean;
  aliases: string[];
  columnAliases: Record<string, string[]>;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export const SHEET_CONFIGS: Record<KnownSheetType, SheetConfig> = {
  STATUS: {
    type: "STATUS",
    headerRow: 6,
    importable: false,
    aliases: ["status"],
    columnAliases: {},
  },
  STATISTICS: {
    type: "STATISTICS",
    headerRow: 1,
    importable: false,
    aliases: ["statistics", "stats"],
    columnAliases: {},
  },
  NON_PLACED: {
    type: "NON_PLACED",
    headerRow: 5,
    importable: true,
    aliases: ["nonplaced", "non_placed", "non placed", "unplaced"],
    columnAliases: {
      rollNo: ["rollno", "rollnumber"],
      registerNo: ["registerno", "registernumber", "regno"],
      name: ["studentname", "name", "nameofstudent"],
      section: ["section", "sec", "class"],
      category: ["category", "community"],
      dob: ["dob", "dateofbirth", "birthdate"],
      tenthPercent: ["10th", "10thpercent", "10thpercentage", "10", "tenth"],
      tenthBoard: ["10thboardofstudy", "10thboard", "tenthboard"],
      twelfthPercent: ["12th", "12thpercent", "12thpercentage", "12", "twelfth"],
      twelfthBoard: ["12thboardofstudy", "12thboard", "twelfthboard"],
      diplomaPercent: ["diploma", "diplomapercent", "diplomapercentage"],
      cgpa: ["cgpaupto5thsem", "cgpaupto4thsem", "cgpaupto6thsem", "cgpa", "latestcgpa"],
      historyOfArrear: ["historyofarrearcount", "historyofarrear", "historyofarrears", "arrears"],
      hostellerDayscholar: ["hostellerdayscholars", "hostellerdayscholar", "accommodation"],
      mobileNo: ["studentmobileno", "mobileno", "mobilenumber", "mobile"],
      altMobileNo: ["alternatemobilenooptional", "alternatemobileno", "altmobileno"],
      officialEmail: ["officialemailid", "officialemail"],
      personalEmail: ["personalemailid", "personalemail", "emailid", "email"],
      address: ["address", "permanentaddress"],
      interested: ["interestedyn", "interested"],
    },
  },
  NOT_INTERESTED: {
    type: "NOT_INTERESTED",
    headerRow: 5,
    importable: true,
    aliases: ["notinterested", "not_interested", "not interested", "notintrested", "not_intrested"],
    columnAliases: {
      section: ["class", "section", "sec"],
      rollNo: ["rollno", "rollnumber"],
      registerNo: ["registerno", "registernumber", "regno"],
      name: ["studentname", "name"],
      aspirations: ["aspirations", "aspiration", "careerplan"],
      dob: ["dob", "dateofbirth"],
      tenthPercent: ["10th", "10thpercent", "10thpercentage", "10"],
      twelfthPercent: ["12th", "12thpercent", "12thpercentage", "12"],
      diplomaPercent: ["diploma", "diplomapercent"],
      cgpa: ["cgpaupto4thsem", "cgpaupto5thsem", "cgpa"],
      historyOfArrear: ["historyofarrear", "historyofarrears", "historyofarrearcount"],
      mobileNo: ["studentmobileno", "mobileno", "mobilenumber"],
      altMobileNo: ["alternatemobileno", "altmobileno"],
      email: ["emailid", "email", "personalemailid", "officialemailid"],
      address: ["address", "permanentaddress"],
    },
  },
  PLACED: {
    type: "PLACED",
    headerRow: 5,
    importable: true,
    aliases: ["placed", "placedstudents"],
    columnAliases: {
      rollNo: ["rollno", "rollnumber"],
      registerNo: ["registerno", "registernumber", "regno"],
      name: ["studentname", "name"],
      category: ["category"],
      section: ["section", "sec", "class"],
      mobileNo: ["mobilenumber", "mobileno", "studentmobileno", "mobile"],
      companyName: ["companyname", "company", "nameofcompany"],
      internshipDuration: ["internshipduration", "duration"],
      startDate: ["startingon", "startdate", "from"],
      endDate: ["endingdate", "enddate", "to"],
      packageText: ["package", "ctc", "salary"],
    },
  },
  CGPA: {
    type: "CGPA",
    headerRow: 1,
    importable: true,
    aliases: ["cgpa", "cgpadetails", "academics"],
    columnAliases: {
      rollNo: ["rollno", "rollnumber"],
      name: ["name", "studentname"],
      gender: ["gender", "sex"],
      tenthPercent: ["10", "01", "10th", "10thpercent"],
      twelfthPercent: ["12", "012", "12th", "12thpercent"],
      diplomaPercent: ["diploma", "diplomapercent"],
      cgpa: ["cgpa"],
      arrearStatus: ["arrearstatus"],
      standingArrears: ["noofstandingarrears", "standingarrears", "arrears"],
    },
  },
};

export function matchSheetType(sheetName: string): KnownSheetType | null {
  const normalized = normalizeToken(sheetName);
  if (!normalized || normalized.includes("masterdb")) {
    return null;
  }

  for (const config of Object.values(SHEET_CONFIGS)) {
    if (config.aliases.some((alias) => normalizeToken(alias) === normalized)) {
      return config.type;
    }
  }
  return null;
}

export function resolveHeaderMap(
  sheetType: ImportableSheetType,
  rawHeaders: unknown[]
): Record<string, number> {
  const aliases = SHEET_CONFIGS[sheetType].columnAliases;
  const map: Record<string, number> = {};

  rawHeaders.forEach((cell, colIdx) => {
    if (cell === null || cell === undefined) return;
    // Handle numeric 0.1 / 0.12 headers in CGPA sheet
    let normalized = "";
    if (typeof cell === "number") {
      if (Math.abs(cell - 0.1) < 0.001) normalized = "01";
      else if (Math.abs(cell - 0.12) < 0.001) normalized = "012";
      else normalized = normalizeToken(String(cell));
    } else {
      normalized = normalizeToken(String(cell));
    }
    if (!normalized) return;

    for (const [fieldKey, fieldAliases] of Object.entries(aliases)) {
      if (map[fieldKey] !== undefined) continue;
      if (fieldAliases.some((a) => normalizeToken(a) === normalized)) {
        map[fieldKey] = colIdx;
        break;
      }
    }
  });

  return map;
}
