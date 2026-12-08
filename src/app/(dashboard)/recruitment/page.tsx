import { PageHeader } from "@/components/layout/page-header";
import { RecruitmentListView } from "@/components/recruitment/recruitment-list-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { getActiveBatch } from "@/services/batch.service";
import { listDomains } from "@/services/domain.service";
import { listRecruitmentDrives } from "@/services/recruitment.service";

export default async function RecruitmentPage() {
  const [, activeBatch, supabase] = await Promise.all([
    requireStaff(),
    getActiveBatch(),
    createClient(),
  ]);

  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const [drives, domains, companiesRes] = await Promise.all([
    activeBatch ? listRecruitmentDrives(activeBatch.id) : Promise.resolve([]),
    listDomains(activeBatch?.id),
    supabase.from("companies").select("id, name").order("name", { ascending: true }),
  ]);

  const companies = companiesRes.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company-wise Recruitment Drives"
        description={`Manage company drives, configurable rounds, domain-based student matching, and round-wise results for Batch ${batchYear}.`}
      />
      <RecruitmentListView drives={drives} companies={companies} domains={domains} />
    </div>
  );
}
