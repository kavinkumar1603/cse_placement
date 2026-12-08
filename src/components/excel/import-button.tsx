import Link from "next/link";
import { Upload } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { ImportableSheetType } from "@/lib/excel/sheet-config";
import { cn } from "@/lib/utils";

interface ImportButtonProps {
  sheet: ImportableSheetType;
  label?: string;
  className?: string;
}

export function ImportButton({
  sheet,
  label = "Import Excel",
  className,
}: ImportButtonProps) {
  return (
    <Link
      href={`/imports?mode=single&sheet=${sheet}`}
      className={cn(buttonVariants({ variant: "outline" }), className)}
    >
      <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  );
}
