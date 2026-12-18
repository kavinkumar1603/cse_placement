import { describe, expect, it } from "vitest";
import {
  normalizeCgpa,
  normalizeDate,
  normalizeMobile,
  normalizeNonNegativeInt,
  normalizePackage,
  normalizePercentage,
  normalizeSection,
  normalizeText,
} from "@/lib/excel/normalizers";

describe("Excel normalizers", () => {
  it("trims and collapses whitespace in text", () => {
    expect(normalizeText("  Sri   Eshwar  ")).toBe("Sri Eshwar");
    expect(normalizeText(null)).toBe("");
  });

  it("normalizes sections A-D including CSE prefixes", () => {
    expect(normalizeSection("A")).toBe("A");
    expect(normalizeSection("CSE B")).toBe("B");
    expect(normalizeSection("cse-c")).toBe("C");
    expect(normalizeSection("IV CSE D")).toBe("D");
    expect(normalizeSection("E")).toBeNull();
  });

  it("normalizes 10-digit mobile numbers and rejects invalid ones", () => {
    expect(normalizeMobile("98765 43210")).toEqual({ value: "9876543210", valid: true });
    expect(normalizeMobile("+91 9876543210")).toEqual({ value: "9876543210", valid: true });
    expect(normalizeMobile("12345")).toEqual({ value: null, valid: false });
    expect(normalizeMobile("")).toEqual({ value: null, valid: true });
  });

  it("normalizes Excel serial dates, Date objects, and dd/mm/yyyy strings", () => {
    expect(normalizeDate("15/08/2006")).toEqual({ value: "2006-08-15", valid: true });
    expect(normalizeDate("2006-08-15")).toEqual({ value: "2006-08-15", valid: true });
    expect(normalizeDate(new Date("2006-08-15T00:00:00Z"))).toEqual({
      value: "2006-08-15",
      valid: true,
    });
    // Excel serial 38944 -> 2006-08-15
    expect(normalizeDate(38944)).toEqual({ value: "2006-08-15", valid: true });
    expect(normalizeDate("not-a-date")).toEqual({ value: null, valid: false });
  });

  it("normalizes percentages including fractional CGPA sheet values", () => {
    expect(normalizePercentage("92.5%")).toEqual({ value: 92.5, valid: true });
    expect(normalizePercentage(0.875, { isFraction: true })).toEqual({
      value: 87.5,
      valid: true,
    });
    expect(normalizePercentage(105)).toEqual({ value: null, valid: false });
  });

  it("normalizes CGPA (0-10) and non-negative integer counts", () => {
    expect(normalizeCgpa("8.45")).toEqual({ value: 8.45, valid: true });
    expect(normalizeCgpa("10.5")).toEqual({ value: null, valid: false });
    expect(normalizeNonNegativeInt("2")).toEqual({ value: 2, valid: true });
    expect(normalizeNonNegativeInt("-1")).toEqual({ value: 0, valid: false });
  });

  it("parses package text into amount + unit", () => {
    expect(normalizePackage("4 LPA")).toEqual({ amount: 4, unit: "LPA", raw: "4 LPA" });
    expect(normalizePackage("4.5")).toEqual({ amount: 4.5, unit: "LPA", raw: "4.5" });
    expect(normalizePackage("12,00,000")).toEqual({
      amount: 1200000,
      unit: "INR",
      raw: "12,00,000",
    });
    expect(normalizePackage("89K per Month(INTERNSHIP) / 44L CTC")).toEqual({
      amount: 44,
      unit: "LPA",
      raw: "89K per Month(INTERNSHIP) / 44L CTC",
    });
    expect(normalizePackage("15k per Month")).toEqual({
      amount: 15000,
      unit: "Stipend/mo",
      raw: "15k per Month",
    });
    // Below one lakh rupees, a "K" or plain amount is a monthly stipend, never LPA.
    expect(normalizePackage("89K")).toEqual({
      amount: 89000,
      unit: "Stipend/mo",
      raw: "89K",
    });
  });

  it("never reads 45k / 11k style amounts as LPA", () => {
    for (const [text, amount] of [
      ["45k", 45000],
      ["11K", 11000],
      ["45 K", 45000],
      ["45000", 45000],
      ["11,000", 11000],
      ["Rs. 45k", 45000],
    ] as const) {
      expect(normalizePackage(text), text).toEqual({ amount, unit: "Stipend/mo", raw: text });
    }
    // One lakh and above is an annual amount in rupees.
    expect(normalizePackage("450K")).toMatchObject({ amount: 450000, unit: "INR" });
    expect(normalizePackage("6,00,000")).toMatchObject({ amount: 600000, unit: "INR" });
    // An explicit CTC still wins over the stipend part.
    expect(normalizePackage("45k per month / 14 CTC")).toMatchObject({ amount: 14, unit: "LPA" });
  });

  it("reads every package format used in the 2027 PLACED sheet", () => {
    const cases: Array<[string, number, string]> = [
      ["4LPA", 4, "LPA"],
      ["4.5 LPA", 4.5, "LPA"],
      ["15K per Month/3.5LPA", 3.5, "LPA"],
      ["40K per Month/15 LPA", 15, "LPA"],
      ["30K per Month/10.8L CTC", 10.8, "LPA"],
      ["35K per Month (INTERNSHIP) / 14.5 CTC", 14.5, "LPA"],
      ["1.1L per Month (INTERNSHIP) / 40 CTC", 40, "LPA"],
      ["1.25L per Month (INTERNSHIP) / 60 CTC", 60, "LPA"],
      ["7.5k per month(intern) / 4 CTC", 4, "LPA"],
      ["35000 per month(INTERNSHIP)/8-12L CTC", 12, "LPA"],
      ["10000-25000 per month(INTERNSHIP)/7.5L CTC", 7.5, "LPA"],
      ["15,500 per month/4.7L CTC", 4.7, "LPA"],
      ["40K per Month", 40000, "Stipend/mo"],
      ["40 K per month(Internship)", 40000, "Stipend/mo"],
      ["25k per month(Internship)", 25000, "Stipend/mo"],
      ["40,000 per month", 40000, "Stipend/mo"],
      ["1,10,000 per month(INTERNSHIP)", 110000, "Stipend/mo"],
      ["6 Lakhs", 6, "LPA"],
    ];
    for (const [raw, amount, unit] of cases) {
      expect(normalizePackage(raw), raw).toEqual({ amount, unit, raw });
    }
  });
});
