import { cache } from "react";
import { unstable_cache } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type BatchRecord = Database["public"]["Tables"]["batches"]["Row"];

let localBatchFallback: { value: BatchRecord | null; expiresAt: number } | null = null;

export function invalidateActiveBatchCache() {
  localBatchFallback = null;
}

const getCachedActiveBatchFromAdmin = unstable_cache(
  async (): Promise<BatchRecord | null> => {
    const supabase = createAdminClient();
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
  },
  ["active-batch-v1"],
  { revalidate: 300, tags: [CACHE_TAGS.batch] }
);

/**
 * Reads the currently active batch from the `batches` table, deduplicated
 * per-request with React `cache()` and cached across requests via `unstable_cache`
 * when `SUPABASE_SERVICE_ROLE_KEY` is configured (invalidated on batch changes).
 */
export const getActiveBatch = cache(async (): Promise<BatchRecord | null> => {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      return await getCachedActiveBatchFromAdmin();
    } catch {
      // Fall back to caller session query if admin client fails
    }
  }

  if (localBatchFallback && Date.now() < localBatchFallback.expiresAt) {
    return localBatchFallback.value;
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

  localBatchFallback = {
    value: data,
    expiresAt: Date.now() + 60_000,
  };

  return data;
});
