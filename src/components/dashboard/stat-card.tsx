import { ArrowUpRight, Info, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatCardTone = "green" | "blue" | "violet" | "orange" | "default";

const TONE_STYLES: Record<
  StatCardTone,
  { container: string; iconBox: string; delta: string }
> = {
  green: {
    container: "bg-emerald-50/75 border-emerald-100/80",
    iconBox: "bg-emerald-400 text-white",
    delta: "text-emerald-600",
  },
  blue: {
    container: "bg-sky-50/80 border-sky-100/80",
    iconBox: "bg-blue-500 text-white",
    delta: "text-emerald-600",
  },
  violet: {
    container: "bg-violet-50/80 border-violet-100/80",
    iconBox: "bg-violet-500 text-white",
    delta: "text-emerald-600",
  },
  orange: {
    container: "bg-orange-50/80 border-orange-100/80",
    iconBox: "bg-orange-400 text-white",
    delta: "text-emerald-600",
  },
  default: {
    container: "bg-white border-border",
    iconBox: "bg-muted text-muted-foreground",
    delta: "text-muted-foreground",
  },
};

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  iconClassName?: string;
  tone?: StatCardTone;
  className?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconClassName,
  tone = "default",
  className,
}: StatCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <div
      className={cn(
        "relative flex flex-col justify-between rounded-2xl border p-4 transition-shadow hover:shadow-xs",
        styles.container,
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {Icon && (
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl shadow-xs",
              styles.iconBox,
              iconClassName
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-black/10 text-muted-foreground/70">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-4 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {value}
          </span>
          {subtitle && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-[11px] font-semibold",
                styles.delta
              )}
            >
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              {subtitle}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
