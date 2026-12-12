const MISSING_RPC_TTL_MS = 300_000;
const missingRpcUntil = new Map<string, number>();

/**
 * Returns true when PostgREST/Postgres reports that a newly introduced RPC
 * has not yet been applied in the connected database, allowing services to
 * fall back cleanly to standard table/view queries.
 */
export function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST202" || error.code === "42883") {
    return true;
  }
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("could not find the function") || msg.includes("does not exist");
}

export function shouldSkipMissingRpc(rpcName: string): boolean {
  const until = missingRpcUntil.get(rpcName);
  if (!until) return false;
  if (Date.now() < until) return true;
  missingRpcUntil.delete(rpcName);
  return false;
}

export function markRpcMissing(rpcName: string, ttlMs = MISSING_RPC_TTL_MS): void {
  missingRpcUntil.set(rpcName, Date.now() + ttlMs);
}
