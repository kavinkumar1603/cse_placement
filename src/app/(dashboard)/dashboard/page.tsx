import { requireStaff } from "@/lib/permissions";

export default async function DashboardPage() {
  const staff = await requireStaff();

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="text-sm text-muted-foreground">
        Signed in as {staff.profile.full_name} ({staff.role}).
      </p>
    </div>
  );
}
