import { AuditLogsView } from "@/components/admin/audit-logs-view";
import { requireAdmin } from "@/lib/permissions";
import { listAuditLogs } from "@/services/audit.service";

export default async function AuditLogsPage() {
  const [, logs] = await Promise.all([requireAdmin(), listAuditLogs()]);

  return <AuditLogsView logs={logs} />;
}
