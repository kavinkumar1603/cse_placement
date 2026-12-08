"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BriefcaseBusiness,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
  UserX,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import type { StaffRole } from "@/types/auth";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const MAIN_NAV_ITEMS: NavItem[] = [
  { label: "STATUS - Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "STATISTICS", href: "/statistics", icon: BarChart3 },
  { label: "PLACED", href: "/placed", icon: BriefcaseBusiness },
  { label: "NON_PLACED", href: "/non-placed", icon: Users },
  { label: "NOT_INTERESTED", href: "/not-interested", icon: UserX },
  { label: "CGPA", href: "/cgpa", icon: GraduationCap },
  { label: "Excel Import / Export", href: "/imports", icon: FileSpreadsheet },
];

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Staff & Settings", href: "/settings", icon: Settings },
  { label: "Audit Logs", href: "/audit-logs", icon: ShieldCheck },
];

interface AppSidebarProps {
  role: StaffRole;
  batchYear: number;
}

export function AppSidebar({ role, batchYear }: AppSidebarProps) {
  const pathname = usePathname();

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Sidebar
      variant="floating"
      collapsible="icon"
      className="[&_[data-slot=sidebar-inner]]:rounded-xl [&_[data-slot=sidebar-inner]]:shadow-md [&_[data-slot=sidebar-inner]]:border [&_[data-slot=sidebar-inner]]:border-sidebar-border/80"
    >
      <SidebarHeader className="border-b border-sidebar-border px-3 py-3 group-data-[collapsible=icon]:px-1.5">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 overflow-hidden group-data-[collapsible=icon]:justify-center"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold text-sidebar-foreground">
              CSE Placement
            </span>
            <span className="truncate text-xs text-sidebar-foreground/70">
              SECE • Batch {batchYear}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60">
            Placement Portal
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1.5">
              {MAIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={item.label}
                      className="rounded-xl transition-colors"
                      render={<Link href={item.href} />}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {role === "admin" && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60">
              Administration
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5">
                {ADMIN_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        className="rounded-xl transition-colors"
                        render={<Link href={item.href} />}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-3 py-2.5 group-data-[collapsible=icon]:hidden">
        <p className="truncate text-[11px] text-sidebar-foreground/60">
          Dept. of CSE • Sri Eshwar College
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
