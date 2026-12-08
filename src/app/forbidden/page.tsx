import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md rounded-xl border border-border/80 text-center shadow-sm">
        <CardHeader className="space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              403 — Access Denied
            </p>
            <CardTitle className="text-xl font-semibold">
              You do not have permission to view this page
            </CardTitle>
            <CardDescription>
              This section is restricted to department placement administrators.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard"
            className={cn(buttonVariants(), "bg-[#162b4d] text-white hover:bg-[#1e3a66]")}
          >
            Back to Dashboard
          </Link>
          <form action={signOutAction}>
            <Button type="submit" variant="outline" className="w-full sm:w-auto">
              Sign Out
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
