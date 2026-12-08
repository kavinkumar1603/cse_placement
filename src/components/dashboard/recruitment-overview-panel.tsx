import Link from "next/link";
import { ArrowRight, Layers, Target, UserCheck, Users, XCircle } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { DomainItem } from "@/services/domain.service";
import type {
  RecruitmentDashboardStats,
  RecruitmentDriveSummary,
} from "@/services/recruitment.service";

interface RecruitmentOverviewPanelProps {
  stats: RecruitmentDashboardStats;
  drives: RecruitmentDriveSummary[];
  domains: DomainItem[];
}

export function RecruitmentOverviewPanel({
  stats,
  drives,
  domains,
}: RecruitmentOverviewPanelProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold tracking-tight">
              Recruitment Pipeline & Drives
            </h3>
            <p className="text-xs text-muted-foreground">
              Live drive progress, unique students in recruitment, and domain availability.
            </p>
          </div>
          <Link
            href="/recruitment"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "rounded-xl text-xs"
            )}
          >
            Manage Drives
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Active Drives"
            value={stats.activeDrivesCount}
            subtitle={`${drives.length} total drives`}
            icon={Target}
            tone="violet"
          />
          <StatCard
            title="Total Applications"
            value={stats.totalApplications}
            subtitle="Across all drives"
            icon={Users}
            tone="blue"
          />
          <StatCard
            title="Students in Recruitment"
            value={stats.uniqueStudentsInRecruitment}
            subtitle="Unique active students"
            icon={UserCheck}
            tone="green"
          />
          <StatCard
            title="Total Eliminations"
            value={stats.totalEliminations}
            subtitle="Company round eliminations"
            icon={XCircle}
            tone="orange"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="rounded-2xl border border-border bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">Round-wise Selections</CardTitle>
            <CardDescription className="text-xs">
              Cleared & final selections per round name.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats.roundWiseSelections.length === 0 ? (
              <p className="py-4 text-xs text-muted-foreground">
                No round results recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {stats.roundWiseSelections.map((r) => (
                  <div
                    key={r.roundName}
                    className="flex items-center justify-between rounded-xl bg-[#f8f9fc] px-3 py-2 text-xs"
                  >
                    <span className="font-medium">{r.roundName}</span>
                    <div className="flex gap-2">
                      <Badge variant="secondary" className="bg-teal-50 text-teal-700">
                        {r.clearedCount} cleared
                      </Badge>
                      {r.selectedCount > 0 && (
                        <Badge variant="secondary" className="bg-emerald-50 text-emerald-700">
                          {r.selectedCount} selected
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-border bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">
              Company-wise Final Selections
            </CardTitle>
            <CardDescription className="text-xs">
              Drive progress and final offers per company.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {drives.length === 0 ? (
              <p className="py-4 text-xs text-muted-foreground">
                No recruitment drives created yet.
              </p>
            ) : (
              <div className="space-y-2">
                {drives.slice(0, 6).map((d) => (
                  <Link
                    key={d.id}
                    href={`/recruitment/${d.id}`}
                    className="flex items-center justify-between rounded-xl bg-[#f8f9fc] px-3 py-2 text-xs transition-colors hover:bg-muted"
                  >
                    <div>
                      <div className="font-semibold">{d.companyName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {d.applicantsCount} applicants • {d.inProgressCount} active
                      </div>
                    </div>
                    <Badge variant="secondary" className="bg-emerald-50 text-emerald-700">
                      {d.selectedCount} selected
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-border bg-white shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-bold">
                Domain-wise Availability
              </CardTitle>
              <CardDescription className="text-xs">
                Total & eligible students per technical domain.
              </CardDescription>
            </div>
            <Link
              href="/domains"
              className="text-xs font-semibold text-[#7367f0] hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {domains.length === 0 ? (
              <p className="py-4 text-xs text-muted-foreground">
                No domains configured yet.
              </p>
            ) : (
              <div className="space-y-2">
                {domains.slice(0, 7).map((dom) => (
                  <div
                    key={dom.id}
                    className="flex items-center justify-between rounded-xl bg-[#f8f9fc] px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <Layers className="h-3.5 w-3.5 text-[#7367f0]" aria-hidden="true" />
                      {dom.name}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      <strong className="text-foreground">{dom.eligibleCount}</strong> eligible /{" "}
                      {dom.studentCount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
