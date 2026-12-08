import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type BatchRecord = Database["public"]["Tables"]["batches"]["Row"];

/**
 * Reads the currently active batch from the `batches` table using the
 * caller's Supabase session (subject to RLS).
 */
export async function getActiveBatch(): Promise<BatchRecord | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("batches")
    .select("id, batch_year, department, is_active, created_at, updated_at")
    .eq("is_active", true)
    .order("batch_year", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data;
}
