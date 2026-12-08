import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/permissions";

export default async function HomePage() {
  await requireStaff();
  redirect("/dashboard");
}
