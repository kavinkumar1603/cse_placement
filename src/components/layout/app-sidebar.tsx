"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BriefcaseBusiness,
  ClipboardList,
  Database,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Target,
  Users,
  UserX,
  type LucideIcon,
  Languages,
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
  { label: "Master Data", href: "/master-data", icon: Database },
  { label: "Recruitment Drives", href: "/recruitment", icon: Target },
  { label: "Company Round Sheet", href: "/company-round-sheet", icon: ClipboardList },
  { label: "Domains & Skills", href: "/domains", icon: Layers },
  { label: "PLACED", href: "/placed", icon: BriefcaseBusiness },
  { label: "NON_PLACED", href: "/non-placed", icon: Users },
  { label: "NOT_INTERESTED", href: "/not-interested", icon: UserX },
  { label: "Japanese Training", href: "/japanese-training", icon: Languages },
  { label: "CGPA", href: "/cgpa", icon: GraduationCap },
  { label: "Excel Import / Export", href: "/imports", icon: FileSpreadsheet },
];

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Staff & Settings", href: "/settings", icon: Settings },
  { label: "Master Log", href: "/audit-logs", icon: ShieldCheck },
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
      variant="sidebar"
      collapsible="icon"
      className="border-r border-sidebar-border bg-sidebar"
    >
      <SidebarHeader className="px-4 py-4 group-data-[collapsible=icon]:px-2">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 overflow-hidden group-data-[collapsible=icon]:justify-center"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7367f0]/15 text-[#7367f0]">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-base font-bold tracking-tight text-foreground">
              CSE Placement
            </span>
            <span className="truncate text-[11px] font-medium text-muted-foreground">
              SECE • Batch {batchYear}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
            Placement Portal
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-2">
              {MAIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={item.label}
                      className="h-10 rounded-xl border border-border/80 bg-white px-3 text-[13px] font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 data-active:border-[#111317] data-active:bg-[#111317] data-active:text-white data-active:shadow-sm"
                      render={<Link href={item.href} prefetch={true} />}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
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
            <SidebarGroupLabel className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
              Administration
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-2">
                {ADMIN_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        className="h-10 rounded-xl border border-border/80 bg-white px-3 text-[13px] font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 data-active:border-[#111317] data-active:bg-[#111317] data-active:text-white data-active:shadow-sm"
                        render={<Link href={item.href} prefetch={true} />}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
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

      <SidebarFooter className="border-t border-sidebar-border px-4 py-3 group-data-[collapsible=icon]:hidden">
        <p className="truncate text-[11px] font-medium text-muted-foreground">
          Dept. of CSE • Sri Eshwar College
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
