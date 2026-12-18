import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStaffRole } from "@/lib/permissions/roles";
import type { Database } from "@/types/database";

const LOGIN_PATH = "/login";
const DEFAULT_AUTHENTICATED_PATH = "/dashboard";

function copyCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
}

// Public endpoints that must work without a session (uptime monitoring).
const PUBLIC_PATHS = new Set(["/api/health"]);

export async function proxy(request: NextRequest) {
  if (PUBLIC_PATHS.has(request.nextUrl.pathname)) {
    return NextResponse.next({ request });
  }

  const url = process.env.NEXT_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub ?? null;

  const { pathname } = request.nextUrl;
  const isLoginRoute = pathname === LOGIN_PATH;
  const isApiRoute = pathname.startsWith("/api/");

  if (!userId) {
    if (isApiRoute) {
      const unauthorizedResponse = NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
      copyCookies(supabaseResponse, unauthorizedResponse);
      return unauthorizedResponse;
    }

    if (!isLoginRoute) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = LOGIN_PATH;
      redirectUrl.search = "";
      const redirectResponse = NextResponse.redirect(redirectUrl);
      copyCookies(supabaseResponse, redirectResponse);
      return redirectResponse;
    }

    return supabaseResponse;
  }

  // Only query `profiles` in proxy when deciding whether to redirect away from
  // `/login` or `/`. Protected pages and API routes already enforce active staff
  // status via `getCurrentStaff()` in layout/route handlers, avoiding a
  // duplicate remote `profiles` query on every navigation and API call.
  if (isLoginRoute || pathname === "/") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", userId)
      .maybeSingle();

    if (profile && profile.is_active && isStaffRole(profile.role)) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = DEFAULT_AUTHENTICATED_PATH;
      redirectUrl.search = "";
      const redirectResponse = NextResponse.redirect(redirectUrl);
      copyCookies(supabaseResponse, redirectResponse);
      return redirectResponse;
    }

    await supabase.auth.signOut();
    if (!isLoginRoute) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = LOGIN_PATH;
      redirectUrl.search = "";
      const redirectResponse = NextResponse.redirect(redirectUrl);
      copyCookies(supabaseResponse, redirectResponse);
      return redirectResponse;
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
