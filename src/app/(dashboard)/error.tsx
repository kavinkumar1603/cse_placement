"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/layout/error-state";

export default function DashboardError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // Production errors from Server Components only carry a digest; it matches
    // the `digest` field logged server-side by `onRequestError`.
    const digest =
      typeof error === "object" && error !== null && "digest" in error
        ? String((error as { digest?: unknown }).digest)
        : undefined;
    console.error("[dashboard] render error", digest ?? error);
  }, [error]);

  return (
    <div className="py-8">
      <ErrorState
        title="Unable to load this page"
        description="An unexpected error occurred while loading placement data. Please try again."
        onRetry={retry}
      />
    </div>
  );
}
