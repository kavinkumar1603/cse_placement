import { redirect } from "next/navigation";

// Company statistics now live on the dashboard. Keep the old URL working
// (bookmarks, revalidated links) instead of rendering a 404.
export default function StatisticsPage() {
  redirect("/dashboard");
}
