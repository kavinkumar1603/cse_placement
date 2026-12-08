import { NextResponse } from "next/server";
import { requireStaffApi } from "@/lib/permissions";
import { getActiveBatch } from "@/services/batch.service";
import { listImportHistory } from "@/services/import.service";

export async function GET() {
  const auth = await requireStaffApi();
  if (auth.errorResponse) return auth.errorResponse;

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return NextResponse.json({ history: [] });
  }

  const history = await listImportHistory(activeBatch.id);
  return NextResponse.json({ history });
}
