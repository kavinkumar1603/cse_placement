import { PageHeader } from "@/components/layout/page-header";
import { CompanyRoundMatrixView } from "@/components/recruitment/company-round-matrix-view";
import { CompanyRoundSheetView } from "@/components/recruitment/company-round-sheet-view";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listCompanyRoundSheet } from "@/services/recruitment.service";
import { getCompanyRoundMatrix } from "@/services/round-sheet-matrix.service";

export default async function CompanyRoundSheetPage() {
  const [, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const [rows, matrix] = activeBatch
    ? await Promise.all([
        listCompanyRoundSheet(activeBatch.id),
        getCompanyRoundMatrix(activeBatch.id),
      ])
    : [[], { drives: [], students: [], cells: [] }];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company Round Sheet"
        description={`Company-wise round outcomes for every student of Batch ${batchYear}.`}
      />
      <Tabs defaultValue="matrix" className="space-y-4">
        <TabsList>
          <TabsTrigger value="matrix">Sheet view (students × companies)</TabsTrigger>
          <TabsTrigger value="list">Application list ({rows.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="matrix">
          <CompanyRoundMatrixView matrix={matrix} />
        </TabsContent>
        <TabsContent value="list">
          <CompanyRoundSheetView rows={rows} batchYear={batchYear} embedded />
        </TabsContent>
      </Tabs>
    </div>
  );
}
