"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isStaffRole } from "@/lib/permissions/roles";
import { checkRateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

export interface LoginActionResult {
  error?: string;
}

const GENERIC_LOGIN_ERROR = "Invalid email or password";
const LOGIN_RATE_LIMIT_MAX = 8;
const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export async function loginAction(input: LoginInput): Promise<LoginActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const hdrs = await headers();
  const forwardedFor = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwardedFor || hdrs.get("x-real-ip") || "unknown";
  const rateKey = `login:${clientIp}:${parsed.data.email.toLowerCase()}`;

  const rate = checkRateLimit(rateKey, {
    maxAttempts: LOGIN_RATE_LIMIT_MAX,
    windowMs: LOGIN_RATE_LIMIT_WINDOW_MS,
  });
  if (!rate.allowed) {
    return {
      error: `Too many login attempts. Please wait ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s) and try again.`,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active || !isStaffRole(profile.role)) {
    await supabase.auth.signOut();
    return { error: GENERIC_LOGIN_ERROR };
  }

  resetRateLimit(rateKey);
  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
