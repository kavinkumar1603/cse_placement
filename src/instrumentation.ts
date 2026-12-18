import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Only validate a running server, never `next build` (CI builds without secrets).
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { checkServerEnv } = await import("@/lib/env");
  const result = checkServerEnv();
  if (result.ok) return;

  const details = [
    ...result.missing.map((name) => `missing ${name}`),
    ...result.problems,
  ].join("; ");

  if (process.env.NODE_ENV === "production") {
    // Fail fast: refuse to boot a misconfigured production server.
    throw new Error(`[startup] Invalid server environment: ${details}`);
  }
  console.warn(`[startup] Environment issues (ignored outside production): ${details}`);
}

/**
 * Structured server-error logging. Vercel (and most hosts) index JSON log
 * lines, so these can be searched and alerted on; `digest` matches the id
 * shown to users by the error pages. Request headers are deliberately not
 * logged because they contain session cookies.
 */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const error = err instanceof Error ? err : null;
  const digest =
    typeof err === "object" && err !== null && "digest" in err
      ? String((err as { digest?: unknown }).digest)
      : undefined;

  console.error(
    JSON.stringify({
      level: "error",
      event: "request_error",
      time: new Date().toISOString(),
      message: error?.message ?? String(err),
      name: error?.name,
      digest,
      stack: error?.stack?.split("\n").slice(0, 8).join("\n"),
      method: request.method,
      path: request.path.split("?")[0],
      routePath: context.routePath,
      routeType: context.routeType,
    })
  );
};
