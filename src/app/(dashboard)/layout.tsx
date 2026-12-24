import { VoiceAssistant } from "@/components/assistant/voice-assistant";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_BATCH_YEAR } from "@/constants";
import { requireStaff } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { isDatabaseOutdated, REQUIRED_MIGRATION } from "@/services/schema.service";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [staff, activeBatch, dbOutdated] = await Promise.all([
    requireStaff(),
    getActiveBatch(),
    isDatabaseOutdated(),
  ]);
  const batchYear = activeBatch?.batch_year ?? DEFAULT_BATCH_YEAR;

  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar role={staff.role} batchYear={batchYear} />
        <SidebarInset className="min-w-0 bg-background">
          <TopBar profile={staff.profile} batchYear={batchYear} />
          <main
            className={
              staff.role === "admin"
                ? "mx-auto w-full max-w-[1400px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24"
                : "mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6"
            }
          >
            {dbOutdated && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                <p className="font-semibold">Database update required</p>
                <p className="mt-0.5 text-amber-800">
                  Some features will fail until the latest SQL migrations are applied. Run every
                  file in <code className="font-mono">supabase/migrations</code> in order, up to{" "}
                  <code className="font-mono">{REQUIRED_MIGRATION}</code>.
                </p>
              </div>
            )}
            {children}
          </main>
        </SidebarInset>
        {staff.role === "admin" && <VoiceAssistant />}
      </SidebarProvider>
    </TooltipProvider>
  );
}
