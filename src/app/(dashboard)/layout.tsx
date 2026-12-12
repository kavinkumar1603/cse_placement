import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [staff, activeBatch] = await Promise.all([requireStaff(), getActiveBatch()]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar role={staff.role} batchYear={batchYear} />
        <SidebarInset className="min-w-0 bg-background">
          <TopBar profile={staff.profile} batchYear={batchYear} />
          <main className="mx-auto w-full max-w-[1400px] flex-1 p-6">{children}</main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
