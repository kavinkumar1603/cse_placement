"use client";

import { Fragment, useDeferredValue, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import {
  Award,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { deleteOfferAction, getOfferFormOptionsAction } from "@/app/(dashboard)/placed/actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExportButton } from "@/components/excel/export-button";
import { ImportButton } from "@/components/excel/import-button";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { invalidateCompanyStudentsCache } from "@/components/placement/company-detail-drawer";
import { SectionTabs, type SectionFilterValue } from "@/components/placement/section-tabs";

const OfferFormDialog = dynamic(
  () => import("@/components/placement/offer-form-dialog").then((m) => m.OfferFormDialog),
  { ssr: false }
);
const ConfirmDialog = dynamic(
  () => import("@/components/layout/confirm-dialog").then((m) => m.ConfirmDialog),
  { ssr: false }
);
const StudentDocumentsDialog = dynamic(
  () =>
    import("@/components/placement/student-documents-dialog").then(
      (m) => m.StudentDocumentsDialog
    ),
  { ssr: false }
);
import type { DocumentViewerStudent } from "@/components/placement/student-documents-dialog";
import { PaginationBar } from "@/components/tables/pagination-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  options?: OfferFormOptions;
  canDelete: boolean;
  batchYear: number;
}

const PLACED_PAGE_SIZE = 20;

function formatOfferPackage(offer: PlacedOfferItem | undefined): string {
  if (!offer) return "—";
  if (offer.packageAmount !== null) {
    return `${offer.packageAmount} ${offer.packageUnit}`;
  }
  return offer.packageRaw ?? "—";
}

export function PlacedView({
  students,
  options: initialOptions,
  canDelete,
  batchYear,
}: PlacedViewProps) {
  const [sectionFilter, setSectionFilter] = useState<SectionFilterValue>("ALL");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PLACED_PAGE_SIZE);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const [offerOptions, setOfferOptions] = useState<OfferFormOptions | null>(
    initialOptions ?? null
  );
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
  const [hasDocsOverrides, setHasDocsOverrides] = useState<
    Record<string, boolean>
  >({});
  const [activeDocStudent, setActiveDocStudent] =
    useState<DocumentViewerStudent | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const getHasDocuments = (student: PlacedStudentRow): boolean =>
    Object.prototype.hasOwnProperty.call(hasDocsOverrides, student.studentId)
      ? hasDocsOverrides[student.studentId]
      : student.hasDocuments;

  const ensureOfferOptionsLoaded = async () => {
    if (offerOptions) return;
    const res = await getOfferFormOptionsAction();
    if (res.success && res.data) {
      setOfferOptions(res.data);
    }
  };

  const openAddOfferDialog = () => {
    setIsAddOpen(true);
    void ensureOfferOptionsLoaded();
  };

  const openEditOfferDialog = (payload: {
    studentId: string;
    studentName: string;
    offer: PlacedOfferItem;
  }) => {
    setEditingOffer(payload);
    void ensureOfferOptionsLoaded();
  };

  const filteredStudents = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return students.filter((student) => {
      if (sectionFilter !== "ALL" && student.section !== sectionFilter) return false;
      if (!q) return true;
      for (const o of student.offers) {
        if (o.companyName.toLowerCase().includes(q)) return true;
      }
      return (
        student.name.toLowerCase().includes(q) ||
        student.registerNo.toLowerCase().includes(q) ||
        (student.rollNo ?? "").toLowerCase().includes(q)
      );
    });
  }, [students, sectionFilter, deferredSearch]);

  const totalItems = filteredStudents.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedStudents = useMemo(
    () => filteredStudents.slice(startIndex, startIndex + pageSize),
    [filteredStudents, startIndex, pageSize]
  );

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
      invalidateCompanyStudentsCache();
      toast.success("Offer deleted.");
      setDeletingOffer(null);
    });
  };

  const totalOffersCount = useMemo(
    () => students.reduce((sum, s) => sum + s.offers.length, 0),
    [students]
  );
  const multiOfferCount = useMemo(
    () => students.filter((s) => s.offers.length > 1).length,
    [students]
  );
  const internshipCount = useMemo(
    () =>
      students.filter((s) => s.offers.some((o) => Boolean(o.internshipDuration))).length,
    [students]
  );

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
            <Button
              type="button"
              onClick={openAddOfferDialog}
              className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add Offer
            </Button>
          </>
        }
      />

      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Placed Students"
            value={students.length}
            subtitle={`Batch ${batchYear}`}
            icon={UserCheck}
            tone="green"
          />
          <StatCard
            title="Total Offers"
            value={totalOffersCount}
            subtitle="All offer letters"
            icon={BriefcaseBusiness}
            tone="blue"
          />
          <StatCard
            title="Multiple Offers"
            value={multiOfferCount}
            subtitle="Students with 2+ offers"
            icon={Award}
            tone="violet"
          />
          <StatCard
            title="With Internships"
            value={internshipCount}
            subtitle="Internship attached"
            icon={Building2}
            tone="orange"
          />
        </div>
      </div>

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Placed Students & Offers
            </CardTitle>
            <CardDescription>
              Expand rows with multiple offers to view all company packages and internship dates.
            </CardDescription>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search student or company..."
                aria-label="Search placed students or company"
                className="pl-9"
              />
            </div>
            <SectionTabs
              value={sectionFilter}
              onValueChange={(val) => {
                setPage(1);
                setSectionFilter(val);
              }}
            />
          </div>
        </CardHeader>

        <CardContent>
          {filteredStudents.length === 0 ? (
            <EmptyState
              title="No placed students found"
              description="Add a placement offer or import the PLACED Excel sheet."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <Table>
                <TableHeader className="bg-[#f8f9fc]">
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
                    <TableHead className="text-center">Documents</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                {paginatedStudents.map((student) => {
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
                                suppressHydrationWarning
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
                        <TableCell className="text-center">
                          {(() => {
                            const hasDocs = getHasDocuments(student);
                            return (
                              <Button
                                type="button"
                                variant={hasDocs ? "secondary" : "outline"}
                                size="sm"
                                className={
                                  hasDocs
                                    ? "h-7 gap-1.5 border-[#7367f0]/25 bg-[#7367f0]/10 px-2.5 text-xs font-medium text-[#5e50ee] hover:bg-[#7367f0]/20"
                                    : "h-7 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                }
                                onClick={() =>
                                  setActiveDocStudent({
                                    studentId: student.studentId,
                                    name: student.name,
                                    registerNo: student.registerNo,
                                    companyName: primaryOffer?.companyName,
                                    hasDocuments: hasDocs,
                                  })
                                }
                              >
                                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                {hasDocs ? "View Docs" : "Add Docs"}
                              </Button>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-right">
                          {primaryOffer && (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  openEditOfferDialog({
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
                          <TableCell colSpan={14} className="p-4">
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
                                                openEditOfferDialog({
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
            <PaginationBar
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              startIndex={startIndex}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
            </div>
          )}
        </CardContent>
      </Card>

      {isAddOpen && (
        <OfferFormDialog
          open={isAddOpen}
          onOpenChange={setIsAddOpen}
          options={offerOptions ?? { students: [], companies: [] }}
        />
      )}

      {editingOffer && (
        <OfferFormDialog
          open={Boolean(editingOffer)}
          onOpenChange={(open) => {
            if (!open) setEditingOffer(null);
          }}
          options={offerOptions ?? { students: [], companies: [] }}
          editingOffer={editingOffer}
        />
      )}

      {deletingOffer && (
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
      )}

      {activeDocStudent && (
        <StudentDocumentsDialog
          student={activeDocStudent}
          onOpenChange={(open) => {
            if (!open) setActiveDocStudent(null);
          }}
          onSaved={(studentId, hasDocuments) => {
            setHasDocsOverrides((prev) => ({
              ...prev,
              [studentId]: hasDocuments,
            }));
            setActiveDocStudent((prev) =>
              prev && prev.studentId === studentId
                ? { ...prev, hasDocuments }
                : prev
            );
          }}
        />
      )}
    </div>
  );
}
