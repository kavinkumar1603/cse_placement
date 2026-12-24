import {
  createAgentUIStreamResponse,
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { runLocalPlacementCoach } from "@/lib/ai/local-placement-coach";
import {
  createPlacementAgent,
  hasConfiguredAiKey,
} from "@/lib/ai/placement-agent";
import { requireAdminApi } from "@/lib/permissions";
import { verifySameOrigin } from "@/lib/security/sanitize";
import { getActiveBatch } from "@/services/batch.service";

export const maxDuration = 60;

function extractLatestUserText(messages: unknown[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i] as Partial<UIMessage> & { content?: unknown };
    if (msg?.role !== "user") continue;
    if (Array.isArray(msg.parts)) {
      const text = msg.parts
        .filter(
          (p): p is { type: "text"; text: string } =>
            Boolean(p && typeof p === "object" && "type" in p && p.type === "text" && "text" in p)
        )
        .map((p) => p.text)
        .join(" ")
        .trim();
      if (text) return text;
    }
    if (typeof msg.content === "string" && msg.content.trim()) {
      return msg.content.trim();
    }
  }
  return "";
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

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

  // Zero-cost local fallback when no AI API key is configured.
  if (!hasConfiguredAiKey()) {
    const query = extractLatestUserText(body.messages);
    const reply = await runLocalPlacementCoach(
      query,
      activeBatch.id,
      activeBatch.batch_year
    );
    const textId = `local-${Date.now()}`;
    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        writer.write({ type: "text-start", id: textId });
        writer.write({ type: "text-delta", id: textId, delta: reply });
        writer.write({ type: "text-end", id: textId });
      },
    });
    return createUIMessageStreamResponse({ stream });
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
