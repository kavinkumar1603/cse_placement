import type { StaffRole } from "@/types/auth";

export type PermissionAction =
  | "dashboard:read"
  | "statistics:read"
  | "students:read"
  | "students:create"
  | "students:update"
  | "students:delete"
  | "companies:manage"
  | "offers:manage"
  | "cgpa:manage"
  | "reports:read"
  | "excel:import"
  | "excel:export"
  | "staff:manage"
  | "settings:manage"
  | "audit_logs:read";

const COORDINATOR_ACTIONS: ReadonlySet<PermissionAction> = new Set([
  "dashboard:read",
  "statistics:read",
  "students:read",
  "students:create",
  "students:update",
  "companies:manage",
  "offers:manage",
  "cgpa:manage",
  "reports:read",
  "excel:import",
  "excel:export",
]);

const ADMIN_ACTIONS: ReadonlySet<PermissionAction> = new Set([
  ...COORDINATOR_ACTIONS,
  "students:delete",
  "staff:manage",
  "settings:manage",
  "audit_logs:read",
]);

export const ROLE_PERMISSIONS: Record<StaffRole, ReadonlySet<PermissionAction>> = {
  admin: ADMIN_ACTIONS,
  coordinator: COORDINATOR_ACTIONS,
};

export function can(role: StaffRole, action: PermissionAction): boolean {
  return ROLE_PERMISSIONS[role].has(action);
}

export function isStaffRole(value: unknown): value is StaffRole {
  return value === "admin" || value === "coordinator";
}
