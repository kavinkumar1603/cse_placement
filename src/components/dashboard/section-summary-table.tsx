import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  CategorySummaryRow,
  PlacementPercentageData,
  SectionSummaryResult,
} from "@/services/dashboard.service";

interface SectionSummaryTableProps {
  summary: SectionSummaryResult;
  percentage: PlacementPercentageData;
}

const HEAD = "py-3 text-right text-xs font-semibold text-muted-foreground";
const PILL = "inline-flex min-w-10 items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-semibold";

/**
 * The STATUS sheet: Section | Placed | Non Placed | Interested | Japanese training |
 * Not Interested | Strength, with a Total row and Percentage = Placed / Interested.
 */
export function SectionSummaryTable({ summary, percentage }: SectionSummaryTableProps) {
  const { rows, totals } = summary;
  const nonPlaced = (r: { nonPlaced: number; interested: number }) => r.nonPlaced + r.interested;
  const interested = (r: { totalStrength: number; notInterested: number }) =>
    r.totalStrength - r.notInterested;

  return (
    <Card className="rounded-2xl border border-border bg-white shadow-xs">
      <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-bold tracking-tight">
            STATUS — Section-wise Placement
          </CardTitle>
          <CardDescription>
            Interested = Strength − Not Interested. Percentage = Placed ÷ Interested.
          </CardDescription>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-[#f8f9fc] px-3.5 py-1.5 text-xs font-semibold tabular-nums">
          <span className="text-muted-foreground">Percentage</span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-600">
            {percentage.percentage}%
          </span>
          <span className="text-muted-foreground">
            ({percentage.placedCount} / {percentage.interestedPool})
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-xl border border-border/80">
          <Table>
            <TableHeader className="bg-[#f8f9fc]">
              <TableRow className="border-b border-border/80 hover:bg-transparent">
                <TableHead className="py-3 text-xs font-semibold text-muted-foreground">
                  Section
                </TableHead>
                <TableHead className={HEAD}>Placed</TableHead>
                <TableHead className={HEAD}>Non Placed</TableHead>
                <TableHead className={HEAD}>Interested</TableHead>
                <TableHead className={HEAD}>Japanese Training</TableHead>
                <TableHead className={HEAD}>Not Interested</TableHead>
                <TableHead className={HEAD}>Strength</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.section} className="border-b border-border/60 hover:bg-[#fafbfe]">
                  <TableCell className="py-3.5 font-semibold text-foreground">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7367f0]/12 text-xs font-bold text-[#7367f0]">
                        {row.section}
                      </span>
                      <span>Section {row.section}</span>
                    </div>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className={`${PILL} bg-emerald-50 text-emerald-600`}>{row.placed}</span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className={`${PILL} bg-amber-50 text-amber-600`}>{nonPlaced(row)}</span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className={`${PILL} bg-blue-50 text-blue-600`}>{interested(row)}</span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className={`${PILL} bg-rose-50 text-rose-600`}>{row.japaneseTraining}</span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className={`${PILL} bg-slate-100 text-slate-600`}>{row.notInterested}</span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right font-bold text-foreground tabular-nums">
                    {row.totalStrength}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow className="bg-[#f8f9fc] font-bold">
                <TableCell className="py-3.5">Total</TableCell>
                <TableCell className="py-3.5 text-right tabular-nums text-emerald-600">
                  {totals.placed}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums text-amber-600">
                  {nonPlaced(totals)}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums text-blue-600">
                  {interested(totals)}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums text-rose-600">
                  {totals.japaneseTraining}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums text-slate-600">
                  {totals.notInterested}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums">{totals.totalStrength}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

/** The STATUS sheet's CATEGORY table: Category (Non Placed) and Category (Placed). */
export function CategorySummaryTable({ categories }: { categories: CategorySummaryRow[] }) {
  const rows = categories.filter((c) => c.total > 0);
  const totals = rows.reduce(
    (acc, r) => ({
      placed: acc.placed + r.placed,
      nonPlaced: acc.nonPlaced + r.nonPlaced,
      japaneseTraining: acc.japaneseTraining + r.japaneseTraining,
      notInterested: acc.notInterested + r.notInterested,
      total: acc.total + r.total,
    }),
    { placed: 0, nonPlaced: 0, japaneseTraining: 0, notInterested: 0, total: 0 }
  );

  return (
    <Card className="rounded-2xl border border-border bg-white shadow-xs">
      <CardHeader className="pb-4">
        <CardTitle className="text-base font-bold tracking-tight">Category-wise Status</CardTitle>
        <CardDescription>Students by category (as recorded in the student profile).</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No student categories recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border/80">
            <Table>
              <TableHeader className="bg-[#f8f9fc]">
                <TableRow className="border-b border-border/80 hover:bg-transparent">
                  <TableHead className="py-3 text-xs font-semibold text-muted-foreground">
                    Category
                  </TableHead>
                  <TableHead className={HEAD}>Category (Non Placed)</TableHead>
                  <TableHead className={HEAD}>Category (Placed)</TableHead>
                  <TableHead className={HEAD}>Japanese Training</TableHead>
                  <TableHead className={HEAD}>Not Interested</TableHead>
                  <TableHead className={HEAD}>Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.category} className="border-b border-border/60 hover:bg-[#fafbfe]">
                    <TableCell className="py-3 font-semibold">{r.category}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{r.nonPlaced}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{r.placed}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{r.japaneseTraining}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{r.notInterested}</TableCell>
                    <TableCell className="py-3 text-right font-bold tabular-nums">{r.total}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="bg-[#f8f9fc] font-bold">
                  <TableCell className="py-3">TOTAL</TableCell>
                  <TableCell className="py-3 text-right tabular-nums">{totals.nonPlaced}</TableCell>
                  <TableCell className="py-3 text-right tabular-nums">{totals.placed}</TableCell>
                  <TableCell className="py-3 text-right tabular-nums">{totals.japaneseTraining}</TableCell>
                  <TableCell className="py-3 text-right tabular-nums">{totals.notInterested}</TableCell>
                  <TableCell className="py-3 text-right tabular-nums">{totals.total}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
