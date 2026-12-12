import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { StaffProfile, StaffSession } from "@/types/auth";
import { can, isStaffRole, type PermissionAction } from "./roles";

export { can, isStaffRole, ROLE_PERMISSIONS, type PermissionAction } from "./roles";

const STAFF_PROFILE_TTL_MS = 15_000;
const MAX_STAFF_CACHE_ENTRIES = 500;
const staffProfileCache = new Map<
  string,
  { value: StaffProfile | null; expiresAt: number }
>();

export function invalidateStaffProfileCache(staffId?: string) {
  if (staffId) {
    staffProfileCache.delete(staffId);
    return;
  }
  staffProfileCache.clear();
}

function toValidStaffSession(
  userId: string,
  claimsEmail: string | undefined,
  profile: StaffProfile | null
): StaffSession | null {
  if (!profile || !profile.is_active || !isStaffRole(profile.role)) {
    return null;
  }
  return {
    userId,
    email: claimsEmail ?? profile.email,
    role: profile.role,
    profile,
  };
}

async function loadStaffSession(forceFresh: boolean): Promise<StaffSession | null> {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  const claimsEmail =
    typeof claimsData?.claims?.email === "string" ? claimsData.claims.email : undefined;

  if (claimsError || !userId) {
    return null;
  }

  if (!forceFresh) {
    const cached = staffProfileCache.get(userId);
    if (cached && Date.now() < cached.expiresAt) {
      return toValidStaffSession(userId, claimsEmail, cached.value);
    }
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();

  if (profileError || !profile) {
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

  if (staffProfileCache.size >= MAX_STAFF_CACHE_ENTRIES) {
    staffProfileCache.clear();
  }
  staffProfileCache.set(userId, {
    value: typedProfile,
    expiresAt: Date.now() + STAFF_PROFILE_TTL_MS,
  });

  return toValidStaffSession(userId, claimsEmail, typedProfile);
}

export const getCurrentStaff = cache(async (): Promise<StaffSession | null> => {
  return loadStaffSession(false);
});

const getCurrentStaffFresh = cache(async (): Promise<StaffSession | null> => {
  return loadStaffSession(true);
});

export async function requireStaff(): Promise<StaffSession> {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/login");
  }
  return staff;
}

export async function requireAdmin(): Promise<StaffSession> {
  const staff = await getCurrentStaffFresh();
  if (!staff) {
    redirect("/login");
  }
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
  const staff = await getCurrentStaffFresh();
  if (!staff) {
    return {
      staff: null,
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (staff.role !== "admin") {
    return {
      staff: null,
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { staff, errorResponse: null };
}
