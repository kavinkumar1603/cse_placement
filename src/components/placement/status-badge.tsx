import { Badge } from "@/components/ui/badge";
import { STATUS_META, type PlacementStatus } from "@/constants";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: PlacementStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const meta = STATUS_META[status];

  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium", meta.badgeClassName, className)}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", meta.dotClassName)}
        aria-hidden="true"
      />
      {meta.label}
    </Badge>
  );
}
