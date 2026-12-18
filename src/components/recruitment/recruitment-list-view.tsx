"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Calendar, Plus, Search, Target, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const DriveFormDialog = dynamic(
  () => import("@/components/recruitment/drive-form-dialog").then((m) => m.DriveFormDialog),
  { ssr: false }
);
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { DomainItem } from "@/services/domain.service";
import type { RecruitmentDriveSummary } from "@/services/recruitment.service";

interface RecruitmentListViewProps {
  drives: RecruitmentDriveSummary[];
  companies: Array<{ id: string; name: string }>;
  domains: DomainItem[];
}

export function RecruitmentListView({
  drives,
  companies,
  domains,
}: RecruitmentListViewProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredDrives = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return drives;
    return drives.filter(
      (d) =>
        d.companyName.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        d.jobRole.toLowerCase().includes(q) ||
        d.status.toLowerCase().includes(q) ||
        (d.ctc ?? "").toLowerCase().includes(q) ||
        d.requiredDomains.some((dom) => dom.name.toLowerCase().includes(q))
    );
  }, [drives, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          {drives.length > 0 && (
            <div className="relative w-full max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company, role, status, or domain..."
                className="h-9 rounded-xl bg-white pl-9 pr-8 text-sm"
                aria-label="Search recruitment drives"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          <div className="text-sm text-muted-foreground">
            {search.trim()
              ? `Showing ${filteredDrives.length} of ${drives.length} ${drives.length === 1 ? "drive" : "drives"}`
              : `${drives.length} recruitment ${drives.length === 1 ? "drive" : "drives"} configured`}
          </div>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="shrink-0 rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
        >
          <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
          New Recruitment Drive
        </Button>
      </div>

      {drives.length === 0 ? (
        <Card className="rounded-2xl border border-border bg-white p-10 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7367f0]/12 text-[#7367f0]">
            <Target className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold">No recruitment drives yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a company recruitment drive to configure rounds, match students by domain, and track round-wise results.
          </p>
          <Button
            onClick={() => setCreateOpen(true)}
            className="mt-4 rounded-xl bg-[#7367f0] text-white hover:bg-[#6256e5]"
          >
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Create First Drive
          </Button>
        </Card>
      ) : filteredDrives.length === 0 ? (
        <Card className="rounded-2xl border border-border bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Search className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-bold">No matching recruitment drives</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            No drives matched &ldquo;{search.trim()}&rdquo;. Try a different company, role, status, or domain.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSearch("")}
            className="mt-3 rounded-xl"
          >
            Clear Search
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {filteredDrives.map((drive) => (
            <Card
              key={drive.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-white shadow-xs transition-shadow hover:shadow-sm"
            >
              <CardHeader className="flex flex-row items-start justify-between gap-2 p-4 pb-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7367f0]/12 text-[#7367f0]">
                    <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <CardTitle className="truncate text-sm font-bold leading-tight">
                      {drive.companyName}
                    </CardTitle>
                    <CardDescription className="truncate text-[11px] font-medium">
                      {drive.title} • {drive.jobRole}
                    </CardDescription>
                  </div>
                </div>
                <Badge
                  variant="secondary"
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize"
                >
                  {drive.status}
                </Badge>
              </CardHeader>

              <CardContent className="space-y-2.5 p-4 pt-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {drive.packageAmount !== null
                      ? `${drive.packageAmount} ${drive.packageUnit}`
                      : drive.packageRaw ?? "—"}
                  </span>
                  {drive.ctc && (
                    <span className="font-semibold text-[#7367f0]">
                      CTC: {drive.ctc}
                    </span>
                  )}
                  {drive.driveDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {drive.driveDate}
                    </span>
                  )}
                  <span>{drive.roundsCount} rounds</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground">
                    {drive.domainMatchMode}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1">
                  {drive.requiredDomains.length === 0 ? (
                    <Badge variant="secondary" className="px-2 py-0 text-[10px]">
                      All Domains
                    </Badge>
                  ) : (
                    <>
                      {drive.requiredDomains.slice(0, 3).map((dom) => (
                        <Badge
                          key={dom.id}
                          variant="secondary"
                          className="rounded-full bg-[#7367f0]/10 px-2 py-0 text-[10px] text-[#7367f0]"
                        >
                          {dom.name}
                        </Badge>
                      ))}
                      {drive.requiredDomains.length > 3 && (
                        <Badge variant="outline" className="rounded-full px-2 py-0 text-[10px]">
                          +{drive.requiredDomains.length - 3}
                        </Badge>
                      )}
                    </>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#f8f9fc] px-2 py-1.5 text-center">
                  <div>
                    <div className="text-xs font-bold tabular-nums">{drive.applicantsCount}</div>
                    <div className="text-[10px] text-muted-foreground">Applicants</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-sky-600 tabular-nums">
                      {drive.inProgressCount}
                    </div>
                    <div className="text-[10px] text-muted-foreground">Active</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-emerald-600 tabular-nums">
                      {drive.selectedCount}
                    </div>
                    <div className="text-[10px] text-muted-foreground">Selected</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-rose-600 tabular-nums">
                      {drive.eliminatedCount}
                    </div>
                    <div className="text-[10px] text-muted-foreground">Eliminated</div>
                  </div>
                </div>

                <div className="flex justify-end pt-0.5">
                  <Link
                    href={`/recruitment/${drive.id}`}
                    className={cn(
                      buttonVariants({ variant: "default", size: "sm" }),
                      "h-7 rounded-lg bg-[#111317] px-2.5 text-xs text-white hover:bg-[#111317]/90"
                    )}
                  >
                    <Users className="mr-1 h-3 w-3" aria-hidden="true" />
                    Manage Drive
                    <ArrowRight className="ml-1 h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {createOpen && (
        <DriveFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          companies={companies}
          domains={domains}
          onSaved={(driveId) => {
            if (driveId) {
              router.push(`/recruitment/${driveId}`);
            } else {
              router.refresh();
            }
          }}
        />
      )}
    </div>
  );
}
