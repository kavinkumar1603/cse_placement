import { NonPlacedView } from "@/components/students/non-placed-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { can, requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listStudents } from "@/services/student.service";

export default async function JapaneseTrainingPage() {
  const [staff, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const students = activeBatch
    ? await listStudents(activeBatch.id, {
        statuses: ["japanese_training"],
      })
    : [];

  return (
    <NonPlacedView
      students={students}
      canDelete={can(staff.role, "students:delete")}
      batchYear={batchYear}
      variant="japanese_training"
    />
  );
}
