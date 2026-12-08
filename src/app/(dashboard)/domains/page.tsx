import { DomainsView } from "@/components/domains/domains-view";
import { PageHeader } from "@/components/layout/page-header";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listDomains, listStudentsWithDomains } from "@/services/domain.service";

export default async function DomainsPage() {
  const [, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const [domains, students] = activeBatch
    ? await Promise.all([
        listDomains(activeBatch.id),
        listStudentsWithDomains(activeBatch.id),
      ])
    : [[], []];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Domains & Skills Management"
        description={`Assign technical domains and skills to Batch ${batchYear} students and filter by ANY or ALL matching domains.`}
      />
      <DomainsView initialDomains={domains} initialStudents={students} />
    </div>
  );
}
