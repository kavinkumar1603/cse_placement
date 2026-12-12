import { describe, expect, it, vi } from "vitest";
import { isMissingRpcError, markRpcMissing, shouldSkipMissingRpc } from "@/lib/supabase/rpc";
import { computePlacementPercentage } from "@/services/dashboard.service";

vi.mock("server-only", () => ({}));

describe("Performance helpers", () => {
  it("computes placement percentage safely from overview counts", () => {
    expect(computePlacementPercentage({ placedCount: 0, totalStudents: 0 })).toEqual({
      placedCount: 0,
      totalStrength: 0,
      percentage: 0,
    });

    expect(computePlacementPercentage({ placedCount: 135, totalStudents: 240 })).toEqual({
      placedCount: 135,
      totalStrength: 240,
      percentage: 56.25,
    });
  });

  it("identifies missing Postgres/PostgREST RPC errors cleanly", () => {
    expect(isMissingRpcError(null)).toBe(false);
    expect(isMissingRpcError({ code: "PGRST202" })).toBe(true);
    expect(isMissingRpcError({ code: "42883" })).toBe(true);
    expect(
      isMissingRpcError({
        message: "Could not find the function public.get_dashboard_summary in the schema cache",
      })
    ).toBe(true);
    expect(isMissingRpcError({ code: "23505", message: "duplicate key value" })).toBe(false);
  });

  it("tracks missing RPCs temporarily with TTL circuit breaker", () => {
    expect(shouldSkipMissingRpc("nonexistent_rpc_test")).toBe(false);
    markRpcMissing("nonexistent_rpc_test", 10_000);
    expect(shouldSkipMissingRpc("nonexistent_rpc_test")).toBe(true);
    markRpcMissing("expired_rpc_test", -1);
    expect(shouldSkipMissingRpc("expired_rpc_test")).toBe(false);
  });
});
