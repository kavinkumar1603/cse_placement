import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { StaffProfile, StaffSession } from "@/types/auth";
import { can, isStaffRole, type PermissionAction } from "./roles";

export { can, isStaffRole, ROLE_PERMISSIONS, type PermissionAction } from "./roles";

export const getCurrentStaff = cache(async (): Promise<StaffSession | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at, updated_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active || !isStaffRole(profile.role)) {
    return null;
  }

  const typedProfile: StaffProfile = {
    id: profile.id,
    full_name: profile.full_name,
    email: profile.email,
    role: profile.role,
    is_active: profile.is_active,
    created_at: profile.created_at,
    updated_at: profile.updated_at,
  };

  return {
    userId: user.id,
    email: user.email ?? typedProfile.email,
    role: typedProfile.role,
    profile: typedProfile,
  };
});

export async function requireStaff(): Promise<StaffSession> {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/login");
  }
  return staff;
}

export async function requireAdmin(): Promise<StaffSession> {
  const staff = await requireStaff();
  if (staff.role !== "admin") {
    redirect("/forbidden");
  }
  return staff;
}

export async function requirePermission(action: PermissionAction): Promise<StaffSession> {
  const staff = await requireStaff();
  if (!can(staff.role, action)) {
    redirect("/forbidden");
  }
  return staff;
}

type ApiAuthResult =
  | { staff: StaffSession; errorResponse: null }
  | { staff: null; errorResponse: NextResponse };

export async function requireStaffApi(): Promise<ApiAuthResult> {
  const staff = await getCurrentStaff();
  if (!staff) {
    return {
      staff: null,
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { staff, errorResponse: null };
}

export async function requireAdminApi(): Promise<ApiAuthResult> {
  const result = await requireStaffApi();
  if (result.errorResponse) {
    return result;
  }
  if (result.staff.role !== "admin") {
    return {
      staff: null,
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return result;
}
