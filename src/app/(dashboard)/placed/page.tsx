import { PlacedView } from "@/components/placement/placed-view";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { can, requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listPlacedStudentsWithOffers } from "@/services/placement.service";

export default async function PlacedPage() {
  const [staff, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  const students = activeBatch
    ? await listPlacedStudentsWithOffers(activeBatch.id)
    : [];

  return (
    <PlacedView
      students={students}
      canDelete={can(staff.role, "students:delete")}
      batchYear={batchYear}
    />
  );
}
