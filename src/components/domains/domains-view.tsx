"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { Layers, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import {
  createDomainAction,
  updateStudentDomainsAction,
} from "@/app/(dashboard)/domains/actions";
import { StatusBadge } from "@/components/placement/status-badge";
import { PaginationBar } from "@/components/tables/pagination-bar";
import { ExportButton } from "@/components/excel/export-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  SECTIONS,
  SELECTABLE_PLACEMENT_STATUSES,
  STATUS_META,
  type DomainMatchMode,
  type PlacementStatus,
  type Section,
} from "@/constants";
import type { DomainItem, StudentDomainRow } from "@/services/domain.service";

interface DomainsViewProps {
  initialDomains: DomainItem[];
  initialStudents: StudentDomainRow[];
}

const DOMAINS_PAGE_SIZE = 20;

export function DomainsView({ initialDomains, initialStudents }: DomainsViewProps) {
  const [domains, setDomains] = useState<DomainItem[]>(initialDomains);
  const [allStudents, setAllStudents] = useState<StudentDomainRow[]>(initialStudents);
  const [selectedDomainIds, setSelectedDomainIds] = useState<string[]>([]);
  const [matchMode, setMatchMode] = useState<DomainMatchMode>("ANY");
  const [section, setSection] = useState<Section | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<PlacementStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DOMAINS_PAGE_SIZE);

  // Add domain dialog
  const [addDomainOpen, setAddDomainOpen] = useState(false);
  const [newDomainName, setNewDomainName] = useState("");
  const [newDomainDesc, setNewDomainDesc] = useState("");
  const [isCreatingDomain, startCreateDomain] = useTransition();

  // Edit student domains dialog
  const [editingStudent, setEditingStudent] = useState<StudentDomainRow | null>(null);
  const [editDomainIds, setEditDomainIds] = useState<string[]>([]);
  const [editSkillsText, setEditSkillsText] = useState("");
  const [isSavingStudent, startSaveStudent] = useTransition();

  const filteredStudents = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return allStudents.filter((st) => {
      if (section !== "ALL" && st.section !== section) return false;
      if (statusFilter !== "ALL") {
        if (statusFilter === "non_placed") {
          if (st.status !== "non_placed" && st.status !== "interested") return false;
        } else if (st.status !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const matchesSearch =
          st.name.toLowerCase().includes(q) ||
          st.registerNo.toLowerCase().includes(q) ||
          (st.rollNo ?? "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      if (selectedDomainIds.length > 0) {
        const stDomIds = new Set(st.domains.map((d) => d.id));
        const matches =
          matchMode === "ALL"
            ? selectedDomainIds.every((id) => stDomIds.has(id))
            : selectedDomainIds.some((id) => stDomIds.has(id));
        if (!matches) return false;
      }
      return true;
    });
  }, [allStudents, section, statusFilter, deferredSearch, selectedDomainIds, matchMode]);

  const totalItems = filteredStudents.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedStudents = useMemo(
    () => filteredStudents.slice(startIndex, startIndex + pageSize),
    [filteredStudents, startIndex, pageSize]
  );

  const toggleFilterDomain = (domainId: string) => {
    setPage(1);
    setSelectedDomainIds((prev) =>
      prev.includes(domainId) ? prev.filter((id) => id !== domainId) : [...prev, domainId]
    );
  };

  const handleCreateDomain = () => {
    if (!newDomainName.trim()) {
      toast.error("Domain name is required.");
      return;
    }
    startCreateDomain(async () => {
      const res = await createDomainAction({
        name: newDomainName.trim(),
        description: newDomainDesc.trim(),
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to create domain.");
        return;
      }
      setDomains((prev) =>
        [...prev, res.data!].sort((a, b) => a.name.localeCompare(b.name))
      );
      setNewDomainName("");
      setNewDomainDesc("");
      setAddDomainOpen(false);
      toast.success(`Domain "${res.data.name}" added.`);
    });
  };

  const openEditStudent = (st: StudentDomainRow) => {
    setEditingStudent(st);
    setEditDomainIds(st.domains.map((d) => d.id));
    setEditSkillsText(st.skills.join(", "));
  };

  const handleSaveStudentDomains = () => {
    if (!editingStudent) return;
    const targetStudentId = editingStudent.id;
    const targetStudentName = editingStudent.name;
    const skills = Array.from(
      new Set(
        editSkillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
    const domainLookup = new Map(domains.map((d) => [d.id, d.name]));
    const updatedDomains = Array.from(new Set(editDomainIds))
      .map((id) => ({ id, name: domainLookup.get(id) ?? "" }))
      .filter((d) => d.name)
      .sort((a, b) => a.name.localeCompare(b.name));

    startSaveStudent(async () => {
      const res = await updateStudentDomainsAction({
        studentId: targetStudentId,
        domainIds: editDomainIds,
        skills,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to update student domains.");
        return;
      }
      setAllStudents((prev) =>
        prev.map((st) =>
          st.id === targetStudentId ? { ...st, domains: updatedDomains, skills } : st
        )
      );
      if (res.data?.domains) {
        setDomains(res.data.domains);
      }
      toast.success(`Updated domains for ${targetStudentName}.`);
      setEditingStudent(null);
    });
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Layers className="h-4 w-4 text-[#7367f0]" aria-hidden="true" />
              Technical Domains ({domains.length})
            </CardTitle>
            <CardDescription>
              Click domains below to filter students. Domain counts reflect assigned students and eligible non-placed students.
            </CardDescription>
          </div>
          <Button
            size="sm"
            onClick={() => setAddDomainOpen(true)}
            className="rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
          >
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Add Domain
          </Button>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {domains.map((dom) => {
              const active = selectedDomainIds.includes(dom.id);
              return (
                <button
                  key={dom.id}
                  type="button"
                  suppressHydrationWarning
                  onClick={() => toggleFilterDomain(dom.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "border-[#111317] bg-[#111317] text-white shadow-xs"
                      : "border-border bg-[#f8f9fc] text-foreground hover:bg-muted"
                  }`}
                >
                  <span>{dom.name}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-muted-foreground"
                    }`}
                  >
                    {dom.studentCount}
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border border-border bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold">
              Student Domain Assignments ({filteredStudents.length})
            </CardTitle>
            <CardDescription>
              Assign multiple domains and technical skills per student.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search
                className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search name or register no..."
                className="pl-8"
              />
            </div>

            <Select
              value={matchMode}
              onValueChange={(val) => {
                const mode = (val ?? "ANY") as DomainMatchMode;
                setPage(1);
                setMatchMode(mode);
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Match mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ANY">Match ANY</SelectItem>
                <SelectItem value="ALL">Match ALL</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={section}
              onValueChange={(val) => {
                const sec = (val ?? "ALL") as Section | "ALL";
                setPage(1);
                setSection(sec);
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Section" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Sections</SelectItem>
                {SECTIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    Section {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(val) => {
                const st = (val ?? "ALL") as PlacementStatus | "ALL";
                setPage(1);
                setStatusFilter(st);
              }}
            >
              <SelectTrigger className="w-36" aria-label="Filter by placement status">
                <SelectValue>
                  {statusFilter === "ALL" ? "All Statuses" : STATUS_META[statusFilter].label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                {SELECTABLE_PLACEMENT_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {STATUS_META[st].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedDomainIds.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage(1);
                  setSelectedDomainIds([]);
                }}
              >
                Clear Domains
              </Button>
            )}

            <ExportButton
              sheet="domains"
              label="Export Excel"
              params={{
                section,
                matchMode,
                search: search.trim() || undefined,
                domainIds:
                  selectedDomainIds.length > 0 ? selectedDomainIds.join(",") : undefined,
              }}
              className="rounded-xl"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader className="bg-[#f8f9fc]">
                <TableRow>
                  <TableHead>Register No</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Sec</TableHead>
                  <TableHead className="text-right">CGPA</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Assigned Domains</TableHead>
                  <TableHead>Skills</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedStudents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                      No students match the selected domain filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedStudents.map((st) => (
                    <TableRow key={st.id} className="hover:bg-[#fafbfe]">
                      <TableCell className="font-mono text-xs">{st.registerNo}</TableCell>
                      <TableCell>
                        <div className="font-medium">{st.name}</div>
                        {st.rollNo && (
                          <div className="text-xs text-muted-foreground">{st.rollNo}</div>
                        )}
                      </TableCell>
                      <TableCell>{st.section}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {st.cgpa !== null ? st.cgpa.toFixed(2) : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={st.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {st.domains.length === 0 ? (
                            <span className="text-xs text-muted-foreground">Unassigned</span>
                          ) : (
                            st.domains.map((d) => (
                              <Badge
                                key={d.id}
                                variant="secondary"
                                className="rounded-full bg-[#7367f0]/10 text-[11px] font-medium text-[#7367f0]"
                              >
                                {d.name}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {st.skills.length === 0 ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            st.skills.map((sk) => (
                              <Badge key={sk} variant="outline" className="text-[11px]">
                                {sk}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditStudent(st)}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            {totalItems > 0 && (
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
            )}
          </div>
        </CardContent>
      </Card>

      {addDomainOpen && (
      <Dialog open={addDomainOpen} onOpenChange={setAddDomainOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Technical Domain</DialogTitle>
            <DialogDescription>
              Create a new domain for student assignment and company drive filtering.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="domain-name">Domain Name *</Label>
              <Input
                id="domain-name"
                value={newDomainName}
                onChange={(e) => setNewDomainName(e.target.value)}
                placeholder="e.g. Embedded Systems"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="domain-desc">Description (optional)</Label>
              <Textarea
                id="domain-desc"
                rows={3}
                value={newDomainDesc}
                onChange={(e) => setNewDomainDesc(e.target.value)}
                placeholder="Short description of the technical domain"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDomainOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateDomain} disabled={isCreatingDomain}>
              {isCreatingDomain ? "Saving..." : "Create Domain"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}

      {editingStudent && (
      <Dialog
        open={Boolean(editingStudent)}
        onOpenChange={(open) => {
          if (!open) setEditingStudent(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Assign Domains & Skills — {editingStudent?.name}
            </DialogTitle>
            <DialogDescription>
              Select all technical domains this student belongs to and list their skills.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Technical Domains</Label>
              <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto rounded-xl border p-3 sm:grid-cols-2">
                {domains.map((dom) => {
                  const checked = editDomainIds.includes(dom.id);
                  return (
                    <label
                      key={dom.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg p-1.5 text-sm hover:bg-muted/60"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) => {
                          const isChecked = c === true;
                          setEditDomainIds((prev) =>
                            isChecked
                              ? [...prev, dom.id]
                              : prev.filter((id) => id !== dom.id)
                          );
                        }}
                      />
                      <span className="truncate">{dom.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="student-skills">Skills (comma-separated)</Label>
              <Input
                id="student-skills"
                value={editSkillsText}
                onChange={(e) => setEditSkillsText(e.target.value)}
                placeholder="React, Node.js, PostgreSQL, Docker"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingStudent(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveStudentDomains} disabled={isSavingStudent}>
              {isSavingStudent ? "Saving..." : "Save Assignments"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}
    </div>
  );
}
