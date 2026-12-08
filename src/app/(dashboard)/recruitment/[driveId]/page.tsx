import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DriveDetailView } from "@/components/recruitment/drive-detail-view";
import { buttonVariants } from "@/components/ui/button";
import { requireStaff } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { getActiveBatch } from "@/services/batch.service";
import { listDomains, listStudentsWithDomains } from "@/services/domain.service";
import { getRecruitmentDriveDetail } from "@/services/recruitment.service";

export default async function DriveDetailPage({
  params,
}: {
  params: Promise<{ driveId: string }>;
}) {
  const { driveId } = await params;
  const [, activeBatch, supabase] = await Promise.all([
    requireStaff(),
    getActiveBatch(),
    createClient(),
  ]);

  const drive = await getRecruitmentDriveDetail(driveId);
  if (!drive) {
    notFound();
  }

  const [domains, companiesRes, initialEligible] = await Promise.all([
    listDomains(activeBatch?.id),
    supabase.from("companies").select("id, name").order("name", { ascending: true }),
    activeBatch
      ? listStudentsWithDomains(activeBatch.id, {
          domainIds: drive.requiredDomains.map((d) => d.id),
          matchMode: drive.domainMatchMode,
          minCgpa: drive.minCgpa ?? undefined,
          maxArrears: drive.maxArrears ?? undefined,
          statuses: ["non_placed", "interested"],
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/recruitment"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "rounded-xl"
          )}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
          All Drives
        </Link>
      </div>

      <DriveDetailView
        drive={drive}
        domains={domains}
        companies={companiesRes.data ?? []}
        initialMatchingStudents={initialEligible}
      />
    </div>
  );
}
