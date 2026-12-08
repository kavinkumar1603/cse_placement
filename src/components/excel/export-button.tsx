import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ExportSheetKind } from "@/services/export.service";

interface ExportButtonProps {
  sheet: ExportSheetKind;
  label: string;
  params?: Record<string, string | undefined>;
  variant?: "default" | "outline" | "secondary";
  className?: string;
}

export function ExportButton({
  sheet,
  label,
  params,
  variant = "outline",
  className,
}: ExportButtonProps) {
  const search = new URLSearchParams();
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value && value !== "ALL") {
        search.set(key, value);
      }
    }
  }
  const queryString = search.toString();
  const href = `/api/exports/${sheet}${queryString ? `?${queryString}` : ""}`;

  return (
    <a href={href} className={cn(buttonVariants({ variant }), className)}>
      <Download className="mr-2 h-4 w-4" aria-hidden="true" />
      {label}
    </a>
  );
}
