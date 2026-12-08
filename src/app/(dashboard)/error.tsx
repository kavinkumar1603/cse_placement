"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/layout/error-state";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <div className="py-8">
      <ErrorState
        title="Unable to load this page"
        description="An unexpected error occurred while loading placement data. Please try again."
        onRetry={reset}
      />
    </div>
  );
}
