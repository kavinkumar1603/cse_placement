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
    <Card className="rounded-xl border shadow-xs">
      <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">STATUS — Section Summary</CardTitle>
          <CardDescription>
            Mutually exclusive placement status breakdown across CSE sections A–D.
          </CardDescription>
        </div>
        <div className="rounded-lg border bg-muted/40 px-3 py-1.5 text-sm font-medium tabular-nums">
          Placement Percentage:{" "}
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            {percentage}%
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow className="hover:bg-transparent">
                <TableHead className="font-semibold">Section</TableHead>
                <TableHead className="text-right font-semibold">Placed</TableHead>
                <TableHead className="text-right font-semibold">Non Placed</TableHead>
                <TableHead className="text-right font-semibold">Interested</TableHead>
                <TableHead className="text-right font-semibold">Not Interested</TableHead>
                <TableHead className="text-right font-semibold">Total Strength</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.section} className="hover:bg-muted/40">
                  <TableCell className="font-medium">Section {row.section}</TableCell>
                  <TableCell className="text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                    {row.placed}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-amber-700 dark:text-amber-400">
                    {row.nonPlaced}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-blue-700 dark:text-blue-400">
                    {row.interested}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {row.notInterested}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {row.totalStrength}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow className="bg-muted/50 font-semibold">
                <TableCell>Total</TableCell>
                <TableCell className="text-right tabular-nums">{totals.placed}</TableCell>
                <TableCell className="text-right tabular-nums">{totals.nonPlaced}</TableCell>
                <TableCell className="text-right tabular-nums">{totals.interested}</TableCell>
                <TableCell className="text-right tabular-nums">{totals.notInterested}</TableCell>
                <TableCell className="text-right tabular-nums">{totals.totalStrength}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
