import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Json | null;
  createdAt: string;
}

export async function listAuditLogs(): Promise<AuditLogItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_logs")
    .select(
      "id, actor_id, action, entity_type, entity_id, details, created_at, profiles(full_name, email)"
    )
    .order("created_at", { ascending: false })
    .limit(250);

  if (error || !data) {
    return [];
  }

  return data.map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      actorId: row.actor_id,
      actorName: profile?.full_name ?? "System",
      actorEmail: profile?.email ?? null,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      details: row.details,
      createdAt: row.created_at,
    };
  });
}
