"use client";

import { useEffect, useState } from "react";
import { getCompanyStudentsAction } from "@/app/(dashboard)/statistics/actions";
import { EmptyState } from "@/components/layout/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CompanyOfferStudentRow, CompanyStatisticRow } from "@/services/company.service";

interface CompanyDetailDrawerProps {
  company: CompanyStatisticRow | null;
  onOpenChange: (open: boolean) => void;
}

function formatPackage(row: CompanyOfferStudentRow): string {
  if (row.packageAmount !== null) {
    return `${row.packageAmount} ${row.packageUnit}`;
  }
  return row.packageRaw ?? "—";
}

export function CompanyDetailDrawer({ company, onOpenChange }: CompanyDetailDrawerProps) {
  const [rows, setRows] = useState<CompanyOfferStudentRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      const result = await getCompanyStudentsAction(company.companyId);
      if (active) {
        setRows(result.data ?? []);
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [company]);

  return (
    <Sheet open={Boolean(company)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{company?.companyName ?? "Company Details"}</SheetTitle>
          <SheetDescription>
            {company
              ? `${company.totalOffers} total offers across ${company.uniqueStudents} unique students.`
              : "Student offers for this company."}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-4">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              title="No offers recorded"
              description="No student offers found for this company in the active batch."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader className="bg-muted/60">
                  <TableRow>
                    <TableHead>Register No</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Sec</TableHead>
                    <TableHead className="text-right">Package</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.offerId}>
                      <TableCell className="font-mono text-xs">{row.registerNo}</TableCell>
                      <TableCell>
                        <div className="font-medium">{row.studentName}</div>
                        {row.roleTitle && (
                          <div className="text-xs text-muted-foreground">{row.roleTitle}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.section}</Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatPackage(row)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
