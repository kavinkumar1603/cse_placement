import { requireAdmin } from "@/lib/permissions";

export default async function SettingsPage() {
  await requireAdmin();

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Staff & Settings</h1>
      <p className="text-sm text-muted-foreground">
        Admin-only staff management and batch configuration.
      </p>
    </div>
  );
}
