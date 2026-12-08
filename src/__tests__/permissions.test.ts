import { describe, expect, it } from "vitest";
import { can, isStaffRole } from "@/lib/permissions/roles";

describe("Role permissions", () => {
  it("recognizes valid staff roles only", () => {
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("coordinator")).toBe(true);
    expect(isStaffRole("student")).toBe(false);
    expect(isStaffRole(null)).toBe(false);
  });

  it("grants admin full access including delete, staff management, settings, and audit logs", () => {
    expect(can("admin", "students:delete")).toBe(true);
    expect(can("admin", "staff:manage")).toBe(true);
    expect(can("admin", "settings:manage")).toBe(true);
    expect(can("admin", "audit_logs:read")).toBe(true);
    expect(can("admin", "excel:import")).toBe(true);
  });

  it("restricts coordinator from delete, staff management, settings, and audit logs", () => {
    expect(can("coordinator", "students:read")).toBe(true);
    expect(can("coordinator", "students:create")).toBe(true);
    expect(can("coordinator", "students:update")).toBe(true);
    expect(can("coordinator", "offers:manage")).toBe(true);
    expect(can("coordinator", "cgpa:manage")).toBe(true);
    expect(can("coordinator", "excel:import")).toBe(true);
    expect(can("coordinator", "excel:export")).toBe(true);

    expect(can("coordinator", "students:delete")).toBe(false);
    expect(can("coordinator", "staff:manage")).toBe(false);
    expect(can("coordinator", "settings:manage")).toBe(false);
    expect(can("coordinator", "audit_logs:read")).toBe(false);
  });
});
