interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();
const SWEEP_THRESHOLD = 5_000;
const HARD_MAX_ENTRIES = 20_000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * NOTE: state is per server instance. On serverless platforms with several
 * warm instances the effective limit is multiplied by the instance count;
 * Supabase Auth's own rate limits remain the backstop. For a hard global
 * limit, back this with a shared store such as Redis / Upstash.
 *
 * In-memory fixed-window rate limiter keyed by an identifier (e.g., IP + email).
 * Evicts expired entries when the store grows to prevent unbounded memory usage.
 */
export function checkRateLimit(
  key: string,
  options: { maxAttempts: number; windowMs: number }
): RateLimitResult {
  const now = Date.now();

  if (store.size > SWEEP_THRESHOLD) {
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(k);
      }
    }
    // Under a flood of unique keys nothing may have expired yet; evict the
    // oldest entries (Map preserves insertion order) to bound memory usage.
    if (store.size > HARD_MAX_ENTRIES) {
      const excess = store.size - HARD_MAX_ENTRIES;
      let removed = 0;
      for (const k of store.keys()) {
        if (removed >= excess) break;
        store.delete(k);
        removed += 1;
      }
    }
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + options.windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, options.maxAttempts - 1),
      retryAfterSeconds: Math.ceil(options.windowMs / 1000),
    };
  }

  if (existing.count >= options.maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, options.maxAttempts - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function resetRateLimit(key: string): void {
  store.delete(key);
}
