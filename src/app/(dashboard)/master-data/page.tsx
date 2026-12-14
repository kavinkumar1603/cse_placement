import { MasterDataView } from "@/components/students/master-data-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { can, requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listStudents } from "@/services/student.service";

export default async function MasterDataPage() {
  const [staff, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const students = activeBatch ? await listStudents(activeBatch.id) : [];

  return (
    <MasterDataView
      students={students}
      canDelete={can(staff.role, "students:delete")}
      batchYear={batchYear}
    />
  );
}
