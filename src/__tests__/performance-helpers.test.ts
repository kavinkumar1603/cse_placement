import { describe, expect, it } from "vitest";
import { isMissingRpcError } from "@/lib/supabase/rpc";
import { computePlacementPercentage } from "@/services/dashboard.service";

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
});
