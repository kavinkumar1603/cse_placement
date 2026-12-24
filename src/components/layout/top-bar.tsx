"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, LogOut, Plus, Settings } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
import { VoiceAssistant } from "@/components/assistant/voice-assistant";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { StaffProfile } from "@/types/auth";

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard", title: "Overview" },
  { prefix: "/master-data", title: "Master Data" },
  { prefix: "/recruitment", title: "Recruitment Drives" },
  { prefix: "/company-round-sheet", title: "Company Round Sheet" },
  { prefix: "/domains", title: "Domains & Skills" },
  { prefix: "/placed", title: "Placed Students" },
  { prefix: "/non-placed", title: "Non-Placed Students" },
  { prefix: "/not-interested", title: "Not Interested Students" },
  { prefix: "/japanese-training", title: "Japanese Training Students" },
  { prefix: "/cgpa", title: "CGPA & Academic Records" },
  { prefix: "/imports", title: "Excel Import / Export" },
  { prefix: "/settings", title: "Staff & Settings" },
  { prefix: "/audit-logs", title: "Audit Logs" },
];

function getPageTitle(pathname: string): string {
  const match = ROUTE_TITLES.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`)
  );
  return match?.title ?? "CSE Placement Portal";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

interface TopBarProps {
  profile: StaffProfile;
  batchYear: number;
}

export function TopBar({ profile, batchYear }: TopBarProps) {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);
  const initials = getInitials(profile.full_name) || "CS";

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-white/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="-ml-1 text-muted-foreground" aria-label="Toggle navigation sidebar" />
        <h2 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
          {pageTitle}
        </h2>
        <Badge
          variant="secondary"
          className="hidden rounded-full bg-[#f4f5f8] px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground sm:inline-flex"
        >
          Batch {batchYear}
        </Badge>
      </div>

      <div className="flex items-center gap-2.5">
        <VoiceAssistant />
        {profile.role === "admin" && (
          <Link
            href="/settings"
            aria-label="Settings"
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
        <Link
          href="/audit-logs"
          aria-label="Activity & Audit Logs"
          className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "flex h-9 items-center gap-2 rounded-full border border-border bg-white px-2 pr-3 hover:bg-muted"
            )}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7367f0]/15 text-[11px] font-bold text-[#7367f0]">
              {initials}
            </span>
            <span className="hidden max-w-28 truncate text-xs font-semibold text-foreground sm:inline">
              {profile.full_name}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold leading-none">{profile.full_name}</p>
                    <Badge variant="secondary" className="capitalize text-[10px]">
                      {profile.role}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                void signOutAction();
              }}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Link
          href="/imports"
          className={cn(
            buttonVariants({ size: "sm" }),
            "h-9 rounded-xl bg-[#7367f0] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#6256e5]"
          )}
        >
          <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
          Import
        </Link>
      </div>
    </header>
  );
}
