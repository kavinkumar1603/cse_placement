import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md rounded-xl border border-border/80 text-center shadow-sm">
        <CardHeader className="space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <FileQuestion className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              404 — Not Found
            </p>
            <CardTitle className="text-xl font-semibold">Page not found</CardTitle>
            <CardDescription>
              The page you are looking for does not exist or has been moved.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Link
            href="/dashboard"
            className={cn(buttonVariants(), "bg-[#162b4d] text-white hover:bg-[#1e3a66]")}
          >
            Back to Dashboard
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
