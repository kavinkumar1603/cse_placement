"use client";

import { usePathname } from "next/navigation";
import { ChevronDown, LogOut, Monitor, Moon, Sun, UserCheck } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
import { useTheme } from "@/components/layout/theme-provider";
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
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { StaffProfile } from "@/types/auth";

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard", title: "STATUS — Dashboard" },
  { prefix: "/statistics", title: "STATISTICS — Company Offers" },
  { prefix: "/placed", title: "PLACED Students" },
  { prefix: "/non-placed", title: "NON_PLACED Students" },
  { prefix: "/not-interested", title: "NOT_INTERESTED Students" },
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

interface TopBarProps {
  profile: StaffProfile;
  batchYear: number;
}

export function TopBar({ profile, batchYear }: TopBarProps) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const pageTitle = getPageTitle(pathname);

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-card/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="-ml-1" aria-label="Toggle navigation sidebar" />
        <Separator orientation="vertical" className="h-5" />
        <h2 className="truncate text-sm font-semibold tracking-tight sm:text-base">
          {pageTitle}
        </h2>
        <Badge variant="outline" className="hidden sm:inline-flex">
          Batch {batchYear}
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Select color theme"
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
          >
            {theme === "dark" ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : theme === "light" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Monitor className="h-4 w-4" aria-hidden="true" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Theme</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setTheme("light")}>
                <Sun className="mr-2 h-4 w-4" aria-hidden="true" />
                Light
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme("dark")}>
                <Moon className="mr-2 h-4 w-4" aria-hidden="true" />
                Dark
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme("system")}>
                <Monitor className="mr-2 h-4 w-4" aria-hidden="true" />
                System
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "flex items-center gap-2"
            )}
          >
            <UserCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span className="hidden max-w-36 truncate sm:inline">
              {profile.full_name}
            </span>
            <Badge variant="secondary" className="capitalize text-[11px]">
              {profile.role}
            </Badge>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{profile.full_name}</p>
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
      </div>
    </header>
  );
}
