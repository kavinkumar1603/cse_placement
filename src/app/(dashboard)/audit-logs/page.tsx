import { requireAdmin } from "@/lib/permissions";

export default async function AuditLogsPage() {
  await requireAdmin();

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Audit Logs</h1>
      <p className="text-sm text-muted-foreground">
        Admin-only activity history and system audit trail.
      </p>
    </div>
  );
}
