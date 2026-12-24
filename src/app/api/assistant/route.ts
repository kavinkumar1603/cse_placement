import { createAgentUIStreamResponse } from "ai";
import { NextResponse } from "next/server";
import {
  createPlacementAgent,
  hasConfiguredAiKey,
} from "@/lib/ai/placement-agent";
import { requireStaffApi } from "@/lib/permissions";
import { verifySameOrigin } from "@/lib/security/sanitize";
import { getActiveBatch } from "@/services/batch.service";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const auth = await requireStaffApi();
  if (auth.errorResponse) return auth.errorResponse;

  if (!hasConfiguredAiKey()) {
    return NextResponse.json(
      {
        error:
          "AI API key not configured. Add GEMINI_API_KEY (or AI_GATEWAY_API_KEY) to .env.local and restart the dev server.",
      },
      { status: 503 }
    );
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return NextResponse.json(
      { error: "No active batch configured." },
      { status: 400 }
    );
  }

  let body: { messages?: unknown; currentPath?: string };
  try {
    body = (await request.json()) as {
      messages?: unknown;
      currentPath?: string;
    };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.messages)) {
    return NextResponse.json(
      { error: "messages array is required." },
      { status: 400 }
    );
  }

  const agent = createPlacementAgent({
    batchId: activeBatch.id,
    batchYear: activeBatch.batch_year,
    actorId: auth.staff.userId,
    role: auth.staff.role,
    currentPath:
      typeof body.currentPath === "string" ? body.currentPath : undefined,
  });

  return createAgentUIStreamResponse({
    agent,
    uiMessages: body.messages,
    onError: (err) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes("customer_verification_required") ||
        msg.includes("add a credit card")
      ) {
        return "Vercel AI Gateway needs card verification, or add a free GEMINI_API_KEY in .env.local (from Google AI Studio) and restart the dev server.";
      }
      if (msg.includes("API key") || msg.includes("401") || msg.includes("403")) {
        return `AI provider authentication failed: ${msg}`;
      }
      return msg || "Unable to process assistant request.";
    },
  });
}
