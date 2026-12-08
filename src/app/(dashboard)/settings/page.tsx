import { SettingsView } from "@/components/admin/settings-view";
import { requireAdmin } from "@/lib/permissions";
import { listBatches, listStaffProfiles } from "@/services/admin.service";

export default async function SettingsPage() {
  const [admin, staffList, batches] = await Promise.all([
    requireAdmin(),
    listStaffProfiles(),
    listBatches(),
  ]);

  return (
    <SettingsView
      currentUserId={admin.userId}
      staffList={staffList}
      batches={batches}
    />
  );
}
