"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { deleteOfferAction } from "@/app/(dashboard)/placed/actions";
import { ExportButton } from "@/components/excel/export-button";
import { ImportButton } from "@/components/excel/import-button";
import { ConfirmDialog } from "@/components/layout/confirm-dialog";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { OfferFormDialog } from "@/components/placement/offer-form-dialog";
import { SectionTabs, type SectionFilterValue } from "@/components/placement/section-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  OfferFormOptions,
  PlacedOfferItem,
  PlacedStudentRow,
} from "@/services/placement.service";

interface PlacedViewProps {
  students: PlacedStudentRow[];
  options: OfferFormOptions;
  canDelete: boolean;
  batchYear: number;
}

function formatOfferPackage(offer: PlacedOfferItem | undefined): string {
  if (!offer) return "—";
  if (offer.packageAmount !== null) {
    return `${offer.packageAmount} ${offer.packageUnit}`;
  }
  return offer.packageRaw ?? "—";
}

export function PlacedView({
  students,
  options,
  canDelete,
  batchYear,
}: PlacedViewProps) {
  const [sectionFilter, setSectionFilter] = useState<SectionFilterValue>("ALL");
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<{
    studentId: string;
    studentName: string;
    offer: PlacedOfferItem;
  } | null>(null);
  const [deletingOffer, setDeletingOffer] = useState<{
    offerId: string;
    label: string;
  } | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((student) => {
      if (sectionFilter !== "ALL" && student.section !== sectionFilter) return false;
      if (!q) return true;
      const companies = student.offers.map((o) => o.companyName.toLowerCase()).join(" ");
      return (
        student.name.toLowerCase().includes(q) ||
        student.registerNo.toLowerCase().includes(q) ||
        (student.rollNo ?? "").toLowerCase().includes(q) ||
        companies.includes(q)
      );
    });
  }, [students, sectionFilter, search]);

  const toggleExpand = (studentId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
      }
      return next;
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingOffer) return;
    startDelete(async () => {
      const result = await deleteOfferAction(deletingOffer.offerId);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete offer.");
        return;
      }
      toast.success("Offer deleted.");
      setDeletingOffer(null);
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="PLACED Students"
        description={`Batch ${batchYear} placed students, offers, and internships (${students.length} distinct students).`}
        actions={
          <>
            <ImportButton sheet="PLACED" label="Import PLACED" />
            <ExportButton
              sheet="placed"
              label="Export PLACED sheet"
              params={{ section: sectionFilter }}
            />
            <Button type="button" onClick={() => setIsAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add Offer
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student or company..."
            aria-label="Search placed students or company"
            className="pl-9"
          />
        </div>
        <SectionTabs value={sectionFilter} onValueChange={setSectionFilter} />
      </div>

      {filteredStudents.length === 0 ? (
        <EmptyState
          title="No placed students found"
          description="Add a placement offer or import the PLACED Excel sheet."
        />
      ) : (
        <div className="rounded-xl border bg-card shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/60">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10" />
                  <TableHead>Roll No</TableHead>
                  <TableHead>Register No</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Section</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Internship Duration</TableHead>
                  <TableHead>Starting On</TableHead>
                  <TableHead>Ending Date</TableHead>
                  <TableHead className="text-right">Package</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => {
                  const primaryOffer = student.offers[0];
                  const hasMultiple = student.offers.length > 1;
                  const isExpanded = expandedIds.has(student.studentId);

                  return (
                    <Fragment key={student.studentId}>
                      <TableRow className="hover:bg-muted/40">
                        <TableCell>
                          {hasMultiple && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleExpand(student.studentId)}
                              aria-label={
                                isExpanded ? "Collapse offers" : "Expand offers"
                              }
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-4 w-4" aria-hidden="true" />
                              )}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {student.rollNo ?? "—"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {student.registerNo}
                        </TableCell>
                        <TableCell className="font-medium">{student.name}</TableCell>
                        <TableCell>{student.category ?? "—"}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{student.section}</Badge>
                        </TableCell>
                        <TableCell>{student.mobileNo ?? "—"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span>{primaryOffer?.companyName ?? "—"}</span>
                            {hasMultiple && (
                              <button
                                type="button"
                                onClick={() => toggleExpand(student.studentId)}
                                className="inline-flex items-center"
                              >
                                <Badge variant="secondary" className="text-[11px]">
                                  {student.offers.length} offers
                                </Badge>
                              </button>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{primaryOffer?.internshipDuration ?? "—"}</TableCell>
                        <TableCell>{primaryOffer?.startDate ?? "—"}</TableCell>
                        <TableCell>{primaryOffer?.endDate ?? "—"}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatOfferPackage(primaryOffer)}
                        </TableCell>
                        <TableCell className="text-right">
                          {primaryOffer && (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setEditingOffer({
                                    studentId: student.studentId,
                                    studentName: student.name,
                                    offer: primaryOffer,
                                  })
                                }
                                aria-label={`Edit offer for ${student.name}`}
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              {canDelete && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() =>
                                    setDeletingOffer({
                                      offerId: primaryOffer.offerId,
                                      label: `${student.name} — ${primaryOffer.companyName}`,
                                    })
                                  }
                                  aria-label={`Delete offer for ${student.name}`}
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>

                      {hasMultiple && isExpanded && (
                        <TableRow className="bg-muted/25 hover:bg-muted/25">
                          <TableCell colSpan={13} className="p-4">
                            <div className="rounded-lg border bg-background p-3 space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                All Offers for {student.name} ({student.offers.length})
                              </p>
                              <div className="overflow-x-auto">
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>Company</TableHead>
                                      <TableHead>Offer Type</TableHead>
                                      <TableHead>Internship Duration</TableHead>
                                      <TableHead>Starting On</TableHead>
                                      <TableHead>Ending Date</TableHead>
                                      <TableHead className="text-right">Package</TableHead>
                                      <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {student.offers.map((offer) => (
                                      <TableRow key={offer.offerId}>
                                        <TableCell className="font-medium">
                                          {offer.companyName}
                                        </TableCell>
                                        <TableCell>{offer.offerType}</TableCell>
                                        <TableCell>{offer.internshipDuration ?? "—"}</TableCell>
                                        <TableCell>{offer.startDate ?? "—"}</TableCell>
                                        <TableCell>{offer.endDate ?? "—"}</TableCell>
                                        <TableCell className="text-right tabular-nums">
                                          {formatOfferPackage(offer)}
                                        </TableCell>
                                        <TableCell className="text-right">
                                          <div className="inline-flex items-center gap-1">
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              onClick={() =>
                                                setEditingOffer({
                                                  studentId: student.studentId,
                                                  studentName: student.name,
                                                  offer,
                                                })
                                              }
                                            >
                                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                            </Button>
                                            {canDelete && (
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="text-destructive hover:text-destructive"
                                                onClick={() =>
                                                  setDeletingOffer({
                                                    offerId: offer.offerId,
                                                    label: `${student.name} — ${offer.companyName}`,
                                                  })
                                                }
                                              >
                                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                              </Button>
                                            )}
                                          </div>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <OfferFormDialog
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        options={options}
      />

      <OfferFormDialog
        open={Boolean(editingOffer)}
        onOpenChange={(open) => {
          if (!open) setEditingOffer(null);
        }}
        options={options}
        editingOffer={editingOffer}
      />

      <ConfirmDialog
        open={Boolean(deletingOffer)}
        onOpenChange={(open) => {
          if (!open) setDeletingOffer(null);
        }}
        title="Delete Placement Offer"
        description={`Are you sure you want to delete the offer (${deletingOffer?.label})?`}
        confirmLabel="Delete Offer"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
