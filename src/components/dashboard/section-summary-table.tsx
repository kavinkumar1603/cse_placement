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
import type { SectionSummaryResult } from "@/services/dashboard.service";

interface SectionSummaryTableProps {
  summary: SectionSummaryResult;
  percentage: number;
}

export function SectionSummaryTable({ summary, percentage }: SectionSummaryTableProps) {
  const { rows, totals } = summary;

  return (
    <Card className="rounded-2xl border border-border bg-white shadow-xs">
      <CardHeader className="flex flex-col gap-2 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-bold tracking-tight">
            Section-wise Placement List
          </CardTitle>
          <CardDescription>
            Mutually exclusive placement status breakdown across CSE sections A–D.
          </CardDescription>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-[#f8f9fc] px-3.5 py-1.5 text-xs font-semibold tabular-nums">
          <span className="text-muted-foreground">Placement Rate</span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-600">
            {percentage}%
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
                <TableHead className="py-3 text-right text-xs font-semibold text-muted-foreground">
                  Placed
                </TableHead>
                <TableHead className="py-3 text-right text-xs font-semibold text-muted-foreground">
                  Non Placed
                </TableHead>
                <TableHead className="py-3 text-right text-xs font-semibold text-muted-foreground">
                  Interested
                </TableHead>
                <TableHead className="py-3 text-right text-xs font-semibold text-muted-foreground">
                  Not Interested
                </TableHead>
                <TableHead className="py-3 text-right text-xs font-semibold text-muted-foreground">
                  Total Strength
                </TableHead>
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
                    <span className="inline-flex min-w-10 items-center justify-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-600">
                      {row.placed}
                    </span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className="inline-flex min-w-10 items-center justify-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-600">
                      {row.nonPlaced}
                    </span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className="inline-flex min-w-10 items-center justify-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-600">
                      {row.interested}
                    </span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right tabular-nums">
                    <span className="inline-flex min-w-10 items-center justify-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      {row.notInterested}
                    </span>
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
                  {totals.nonPlaced}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums text-sky-600">
                  {totals.interested}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums text-slate-600">
                  {totals.notInterested}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums">
                  {totals.totalStrength}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
