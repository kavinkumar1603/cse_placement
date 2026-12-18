import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatCardTone = "green" | "blue" | "violet" | "orange" | "rose" | "slate" | "default";

const TONE_STYLES: Record<StatCardTone, { container: string; iconBox: string }> = {
  green: { container: "bg-emerald-50/70 border-emerald-100", iconBox: "bg-emerald-500 text-white" },
  blue: { container: "bg-sky-50/70 border-sky-100", iconBox: "bg-blue-500 text-white" },
  violet: { container: "bg-violet-50/70 border-violet-100", iconBox: "bg-violet-500 text-white" },
  orange: { container: "bg-orange-50/70 border-orange-100", iconBox: "bg-orange-400 text-white" },
  rose: { container: "bg-rose-50/70 border-rose-100", iconBox: "bg-rose-500 text-white" },
  slate: { container: "bg-slate-50 border-slate-200", iconBox: "bg-slate-500 text-white" },
  default: { container: "bg-white border-border", iconBox: "bg-muted text-muted-foreground" },
};

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  iconClassName?: string;
  tone?: StatCardTone;
  href?: string;
  className?: string;
}

/**
 * Fixed layout (icon + title, value, one-line subtitle) so every card in a
 * grid row has the same height whatever its text length.
 */
export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconClassName,
  tone = "default",
  href,
  className,
}: StatCardProps) {
  const styles = TONE_STYLES[tone];

  const content = (
    <>
      <div className="flex items-center gap-3">
        {Icon && (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-xs",
              styles.iconBox,
              iconClassName
            )}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
        )}
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">{title}</p>
        {href && (
          <ArrowUpRight
            className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-foreground"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="mt-4">
        <p className="truncate text-2xl font-bold leading-tight tracking-tight text-foreground tabular-nums">
          {value}
        </p>
        <p
          className="mt-1 min-h-4 truncate text-xs text-muted-foreground"
          title={subtitle}
        >
          {subtitle ?? "\u00a0"}
        </p>
      </div>
    </>
  );

  const cardClassName = cn(
    "group flex h-full min-w-0 flex-col justify-between rounded-xl border p-4 transition-all",
    href &&
      "cursor-pointer hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    styles.container,
    className
  );

  if (href) {
    return (
      <Link href={href} className={cardClassName} aria-label={`Open ${title}`}>
        {content}
      </Link>
    );
  }

  return <div className={cardClassName}>{content}</div>;
}
