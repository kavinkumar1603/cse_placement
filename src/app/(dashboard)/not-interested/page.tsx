import { NotInterestedView } from "@/components/students/not-interested-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { can, requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listStudents } from "@/services/student.service";

export default async function NotInterestedPage() {
  const [staff, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const students = activeBatch
    ? await listStudents(activeBatch.id, {
        statuses: ["not_interested"],
      })
    : [];

  return (
    <NotInterestedView
      students={students}
      canDelete={can(staff.role, "students:delete")}
      batchYear={batchYear}
    />
  );
}
