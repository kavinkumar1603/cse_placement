import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CompanyRoundMatrixView } from "@/components/recruitment/company-round-matrix-view";
import {
  CategorySummaryTable,
  SectionSummaryTable,
} from "@/components/dashboard/section-summary-table";
import { matrixCellLabel, toMatrixOutcome, type CompanyRoundMatrix } from "@/lib/round-sheet-matrix";

vi.mock("server-only", () => ({}));

describe("Company round Sheet cell mapping", () => {
  it("words drive results exactly like the workbook", () => {
    const label = (...args: Parameters<typeof toMatrixOutcome>) => {
      const { outcome, round } = toMatrixOutcome(...args);
      return matrixCellLabel(outcome, round);
    };
    expect(label("FINALLY_SELECTED", null, 3, null)).toBe("Placed");
    expect(label("ELIMINATED", null, 3, 2)).toBe("Eliminated R2");
    expect(label("ELIMINATED", null, 4, null)).toBe("Eliminated R4");
    expect(label("WITHDRAWN", "Absent", 1, null)).toBe("Absent");
    expect(label("WITHDRAWN", "not attended", 1, null)).toBe("Not Attended");
    expect(label("WITHDRAWN", "left", 1, null)).toBe("Withdrawn");
    expect(label("PENDING", null, 2, null)).toBe("Attended");
    expect(label("CLEARED", null, 2, null)).toBe("Attended");
    expect(label("ON_HOLD", null, 2, null)).toBe("On Hold");
  });
});

describe("Workbook views render", () => {
  it("renders the students x companies sheet", () => {
    const matrix: CompanyRoundMatrix = {
      drives: [
        { id: "d1", title: "Microsoft", companyName: "Microsoft", status: "completed" },
        { id: "d2", title: "Danfoss (2)", companyName: "Danfoss", status: "active" },
      ],
      students: [
        { id: "s1", rollNo: "23CS001", registerNo: "R1", name: "AADHI", section: "A", gender: "Male", status: "placed" },
        { id: "s2", rollNo: "23CS176", registerNo: "R2", name: "SUSHANT", section: "C", gender: "Male", status: "japanese_training" },
      ],
      cells: [
        [0, 0, "ELIMINATED", 2],
        [0, 1, "PLACED", 0],
        [1, 1, "ABSENT", 0],
      ],
    };
    const html = renderToStaticMarkup(<CompanyRoundMatrixView matrix={matrix} />);
    expect(html).toContain("Eliminated R2");
    expect(html).toContain("Placed");
    expect(html).toContain("Absent");
    expect(html).toContain("Japanese Training");
    expect(html).toContain('href="/recruitment/d1"');
    expect(html).toContain('title="Not Eligible"');
  });

  it("renders the STATUS and category tables with the workbook formula", () => {
    const html = renderToStaticMarkup(
      <>
        <SectionSummaryTable
          summary={{
            rows: [
              { section: "A", placed: 55, nonPlaced: 9, interested: 0, notInterested: 4, japaneseTraining: 2, totalStrength: 70 },
            ],
            totals: { placed: 55, nonPlaced: 9, interested: 0, notInterested: 4, japaneseTraining: 2, totalStrength: 70 },
          }}
          percentage={{ placedCount: 55, totalStrength: 70, interestedPool: 66, percentage: 83.33 }}
        />
        <CategorySummaryTable
          categories={[{ category: "A", placed: 52, nonPlaced: 2, japaneseTraining: 0, notInterested: 1, total: 55 }]}
        />
      </>
    );
    expect(html).toContain("Japanese Training");
    expect(html).toContain(">66<"); // Interested = Strength - Not Interested
    expect(html).toContain("83.33%");
    expect(html).toContain("Category (Placed)");
  });
});
