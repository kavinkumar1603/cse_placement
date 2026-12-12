import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type BatchRecord = Database["public"]["Tables"]["batches"]["Row"];

const ACTIVE_BATCH_TTL_MS = 60_000;
let cachedActiveBatch: { value: BatchRecord | null; expiresAt: number } | null = null;

export function invalidateActiveBatchCache() {
  cachedActiveBatch = null;
}

/**
 * Reads the currently active batch from the `batches` table using the
 * caller's Supabase session (subject to RLS), cached per-request via React
 * `cache()` and across requests for 60s (non-PII department metadata).
 */
export const getActiveBatch = cache(async (): Promise<BatchRecord | null> => {
  if (cachedActiveBatch && Date.now() < cachedActiveBatch.expiresAt) {
    return cachedActiveBatch.value;
  }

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

  cachedActiveBatch = {
    value: data,
    expiresAt: Date.now() + ACTIVE_BATCH_TTL_MS,
  };

  return data;
});
