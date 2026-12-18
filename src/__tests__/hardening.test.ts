import { describe, expect, it } from "vitest";
import { toPublicDbError, toPublicErrorMessage, UserFacingError } from "@/lib/errors";
import { normalizeDate } from "@/lib/excel/normalizers";
import { chunk, fetchAllRows } from "@/lib/supabase/paginate";
import { escapeLikePattern, verifySameOrigin } from "@/lib/security/sanitize";
import { createStaffSchema } from "@/lib/validations/admin";
import { confirmImportSchema } from "@/lib/validations/import";
import { offerFormSchema } from "@/lib/validations/placement";
import { isUuid } from "@/lib/validations/recruitment";
import { toLpa } from "@/services/company.service";

const UUID = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";

describe("LIKE pattern escaping", () => {
  it("escapes wildcards so names match exactly", () => {
    expect(escapeLikePattern("A_B%C")).toBe("A\\_B\\%C");
    expect(escapeLikePattern("back\\slash")).toBe("back\\\\slash");
    expect(escapeLikePattern("Zoho Corp")).toBe("Zoho Corp");
  });
});

describe("verifySameOrigin without an Origin header", () => {
  const req = (headers: Record<string, string>) =>
    new Request("https://portal.example.edu/api/imports/confirm", { method: "POST", headers });

  it("rejects cross-site browser requests identified by Fetch Metadata", () => {
    expect(verifySameOrigin(req({ host: "portal.example.edu", "sec-fetch-site": "cross-site" }))).toBe(
      false
    );
    expect(verifySameOrigin(req({ host: "portal.example.edu", "sec-fetch-site": "same-site" }))).toBe(
      false
    );
  });

  it("allows same-origin and non-browser requests", () => {
    expect(verifySameOrigin(req({ host: "portal.example.edu", "sec-fetch-site": "same-origin" }))).toBe(
      true
    );
    expect(verifySameOrigin(req({ host: "portal.example.edu" }))).toBe(true);
  });
});

describe("Safe error messages", () => {
  it("only exposes UserFacingError messages", () => {
    expect(toPublicErrorMessage(new UserFacingError("Batch exists."), "Failed")).toBe("Batch exists.");
    expect(toPublicErrorMessage(new Error('relation "students" violates ...'), "Failed")).toBe("Failed");
    expect(toPublicErrorMessage("boom", "Failed")).toBe("Failed");
  });

  it("maps database errors without leaking internals", () => {
    expect(toPublicDbError({ code: "P0001", message: "Recruitment drive not found" }, "x")).toBe(
      "Recruitment drive not found"
    );
    expect(
      toPublicDbError({ code: "23505", message: 'duplicate key value violates "uq_secret_idx"' }, "x")
    ).not.toContain("uq_secret_idx");
    expect(toPublicDbError({ code: "XX000", message: "internal detail" }, "Fallback")).toBe("Fallback");
    expect(toPublicDbError(null, "Fallback")).toBe("Fallback");
  });
});

describe("normalizeDate calendar validation", () => {
  it("rejects dates that do not exist", () => {
    expect(normalizeDate("31.02.2026")).toEqual({ value: null, valid: false });
    expect(normalizeDate("2025-02-29")).toEqual({ value: null, valid: false });
    expect(normalizeDate("31/04/2006")).toEqual({ value: null, valid: false });
  });

  it("still accepts real dates including leap days", () => {
    expect(normalizeDate("29.02.2024")).toEqual({ value: "2024-02-29", valid: true });
    expect(normalizeDate("2006-8-5")).toEqual({ value: "2006-08-05", valid: true });
  });
});

describe("Package statistics conversion", () => {
  it("excludes monthly stipends from LPA statistics", () => {
    expect(toLpa(25000, "Stipend/mo")).toBeNull();
  });

  it("converts INR and keeps LPA values", () => {
    expect(toLpa(450000, "INR")).toBe(4.5);
    expect(toLpa(7.25, "LPA")).toBe(7.25);
    expect(toLpa(null, "LPA")).toBeNull();
  });

  it("never counts a rupee amount below one lakh as a package", () => {
    expect(toLpa(110000, "Stipend/mo")).toBeNull(); // "1,10,000 per month"
    expect(toLpa(45000, "INR")).toBeNull(); // "45k" entered as INR
    expect(toLpa(11000, "INR")).toBeNull();
    expect(toLpa(100000, "INR")).toBe(1);
  });
});

describe("Offer form validation", () => {
  const base = {
    studentId: UUID,
    companyId: UUID,
    newCompanyName: "",
    packageAmount: "6",
    packageUnit: "LPA" as const,
    offerType: "Full Time",
    offerDate: "",
    internshipDuration: "",
    startDate: "",
    endDate: "",
    stipend: "",
  };

  it("accepts a valid offer", () => {
    expect(offerFormSchema.safeParse(base).success).toBe(true);
  });

  it("rejects malformed dates, inverted ranges and non-UUID company ids", () => {
    expect(offerFormSchema.safeParse({ ...base, offerDate: "2026-02-30" }).success).toBe(false);
    expect(
      offerFormSchema.safeParse({ ...base, startDate: "2026-06-10", endDate: "2026-06-01" }).success
    ).toBe(false);
    expect(offerFormSchema.safeParse({ ...base, companyId: "not-a-uuid" }).success).toBe(false);
  });
});

describe("Staff and ID validation", () => {
  it("requires staff passwords of at least 8 characters", () => {
    const staff = { fullName: "Staff User", email: "staff@example.edu", role: "coordinator" };
    expect(createStaffSchema.safeParse({ ...staff, password: "short12" }).success).toBe(false);
    expect(createStaffSchema.safeParse({ ...staff, password: "longer123" }).success).toBe(true);
  });

  it("validates UUIDs", () => {
    expect(isUuid(UUID)).toBe(true);
    expect(isUuid("1 or 1=1")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});

describe("Import confirmation payload validation", () => {
  const studentRow = {
    rowNumber: 6,
    register_no: "7376221CS101",
    roll_no: "22CS101",
    name: "Student One",
    section: "A",
    gender: null,
    dob: "2004-05-01",
    category: null,
    hosteller_dayscholar: null,
    mobile_no: "9876543210",
    alt_mobile_no: null,
    official_email: null,
    personal_email: null,
    address: null,
    aspirations: null,
    tenth_percent: 92.5,
    tenth_board: null,
    twelfth_percent: 88,
    twelfth_board: null,
    diploma_percent: null,
    cgpa: 8.4,
    cgpa_semester: 5,
    history_of_arrear: 0,
    status: "non_placed",
  };
  const payload = (rows: unknown[]) => ({
    fileName: "batch.xlsx",
    cgpaSemester: 5,
    parsedData: { nonPlacedRows: rows, notInterestedRows: [], placedRows: [], cgpaRows: [] },
    errors: [],
  });

  it("accepts rows produced by the sheet parsers", () => {
    expect(confirmImportSchema.safeParse(payload([studentRow])).success).toBe(true);
  });

  it("rejects tampered rows", () => {
    expect(confirmImportSchema.safeParse(payload([{ ...studentRow, status: "admin" }])).success).toBe(
      false
    );
    expect(confirmImportSchema.safeParse(payload([{ ...studentRow, cgpa: 42 }])).success).toBe(false);
    expect(confirmImportSchema.safeParse(payload([{ ...studentRow, dob: "yesterday" }])).success).toBe(
      false
    );
    expect(confirmImportSchema.safeParse(payload([{ ...studentRow, section: "Z" }])).success).toBe(
      false
    );
  });
});

describe("Pagination helpers", () => {
  it("fetches every page until a short page is returned", async () => {
    const source = Array.from({ length: 2500 }, (_, i) => i);
    const { data, error } = await fetchAllRows(async (from, to) => ({
      data: source.slice(from, to + 1),
      error: null,
    }));
    expect(error).toBeNull();
    expect(data).toHaveLength(2500);
  });

  it("chunks lists", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe("Server environment validation", () => {
  it("reports missing variables and exposed service-role keys", async () => {
    const { checkServerEnv } = await import("@/lib/env");
    expect(checkServerEnv({ NODE_ENV: "production" } as NodeJS.ProcessEnv).missing).toHaveLength(3);

    const good = {
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
      SUPABASE_SERVICE_ROLE_KEY: "service",
    } as NodeJS.ProcessEnv;
    expect(checkServerEnv(good).ok).toBe(true);

    const leaked = { ...good, NEXT_PUBLIC_SERVICE_KEY: "service" } as NodeJS.ProcessEnv;
    expect(checkServerEnv(leaked).ok).toBe(false);

    const insecure = { ...good, NEXT_PUBLIC_SUPABASE_URL: "http://abc.supabase.co" } as NodeJS.ProcessEnv;
    expect(checkServerEnv(insecure).ok).toBe(false);
  });
});
