"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from "ai";
import {
  BotMessageSquare,
  Check,
  History,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Pencil,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { cn } from "@/lib/utils";

const QUICK_PROMPTS = [
  "Who is eliminated in most companies?",
  "Top elimination reasons",
  "Show placement summary",
  "List active recruitment drives",
  "Find non-placed students with CGPA above 8",
];

const CONFIRM_PHRASES = new Set([
  "confirm",
  "yes",
  "approve",
  "approved",
  "proceed",
  "ok",
  "okay",
  "save",
  "do it",
]);

const CANCEL_PHRASES = new Set(["cancel", "no", "deny", "stop", "abort"]);
const UNDO_PHRASES = new Set(["undo", "revert", "undo last", "undo that"]);

const STORAGE_SESSIONS_KEY = "cse_placement_assistant_sessions_v1";
const STORAGE_ACTIVE_ID_KEY = "cse_placement_assistant_active_id_v1";
const MAX_SAVED_SESSIONS = 25;

interface ChatSessionRecord {
  id: string;
  title: string;
  updatedAt: string;
  messages: UIMessage[];
}

interface ToolPartLike {
  type: string;
  toolCallId?: string;
  state?: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  approval?: {
    id: string;
    isAutomatic?: boolean;
    approved?: boolean;
    requestReason?: string;
  };
}

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function deriveSessionTitle(messages: UIMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New conversation";
  const text = firstUser.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .trim();
  if (!text) return "Voice conversation";
  return text.length > 52 ? `${text.slice(0, 52)}...` : text;
}

function loadSavedSessions(): ChatSessionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatSessionRecord[]) : [];
  } catch {
    return [];
  }
}

function saveSessionsToStorage(sessions: ChatSessionRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_SESSIONS_KEY,
      JSON.stringify(sessions.slice(0, MAX_SAVED_SESSIONS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function formatRelativeTime(isoDate: string): string {
  const ms = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(ms) || ms < 60_000) return "Just now";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function getPendingApproval(messages: UIMessage[]): ToolPartLike | null {
  for (let m = messages.length - 1; m >= 0; m--) {
    const msg = messages[m];
    if (msg?.role !== "assistant") continue;
    for (const part of msg.parts as ToolPartLike[]) {
      if (
        part.type.startsWith("tool-") &&
        part.state === "approval-requested" &&
        part.approval &&
        !part.approval.isAutomatic
      ) {
        return part;
      }
    }
  }
  return null;
}

function formatApprovalSummary(part: ToolPartLike): {
  title: string;
  details: string[];
} {
  const input = part.input ?? {};
  const toolName = part.type.replace(/^tool-/, "");

  if (toolName === "addStudentsToDrive") {
    const names = Array.isArray(input.studentNames)
      ? (input.studentNames as string[])
      : [];
    return {
      title: `Add ${names.length} student(s) to ${String(input.driveName ?? "drive")}`,
      details: names.length > 0 ? [`Students: ${names.join(", ")}`] : [],
    };
  }

  if (toolName === "updateRoundResults") {
    const names = Array.isArray(input.studentNames)
      ? (input.studentNames as string[])
      : [];
    return {
      title: `Mark ${names.length} student(s) as ${String(input.result ?? "")}`,
      details: [
        `Drive: ${String(input.driveName ?? "—")} • Round: ${String(input.roundName ?? "—")}`,
        ...(names.length > 0 ? [`Students: ${names.join(", ")}`] : []),
      ],
    };
  }

  if (toolName === "updateStudentStatus") {
    return {
      title: `Update status for ${String(input.studentName ?? "student")}`,
      details: [`New status: ${String(input.status ?? "")}`],
    };
  }

  return {
    title: `Confirm ${toolName}`,
    details: [],
  };
}

function speakText(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 400));
  utterance.rate = 1.05;
  window.speechSynthesis.speak(utterance);
}

export function VoiceAssistant() {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [inputText, setInputText] = useState("");
  const [modifyPrompt, setModifyPrompt] = useState("");
  const [showModifyInput, setShowModifyInput] = useState(false);
  const [undoneMap, setUndoneMap] = useState<Record<string, string>>({});
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [savedSessions, setSavedSessions] = useState<ChatSessionRecord[]>([]);
  const hydratedRef = useRef(false);

  const pathname = usePathname();
  const router = useRouter();
  const pathnameRef = useRef(pathname);
  const handledToolCallsRef = useRef<Set<string>>(new Set());
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenMessageIdRef = useRef<string | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/assistant",
        body: () => ({ currentPath: pathnameRef.current }),
      }),
    []
  );

  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    stop,
    addToolApprovalResponse,
    status,
    error,
    clearError,
  } = useChat({
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const isBusy = status === "streaming" || status === "submitted";
  const pendingApproval = useMemo(() => getPendingApproval(messages), [messages]);

  const latestUndoable = useMemo(() => {
    for (let m = messages.length - 1; m >= 0; m--) {
      const msg = messages[m];
      if (msg?.role !== "assistant") continue;
      for (let p = msg.parts.length - 1; p >= 0; p--) {
        const part = msg.parts[p] as ToolPartLike;
        if (
          part.toolCallId &&
          part.state === "output-available" &&
          part.output?.success &&
          part.output?.undoPayload &&
          !undoneMap[part.toolCallId]
        ) {
          return { toolCallId: part.toolCallId, undoPayload: part.output.undoPayload };
        }
      }
    }
    return null;
  }, [messages, undoneMap]);

  const handleUndo = useCallback(
    async (toolCallId: string, undoPayload: unknown) => {
      if (undoingId) return;
      setUndoingId(toolCallId);
      setUndoError(null);
      try {
        const res = await fetch("/api/assistant/undo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(undoPayload),
        });
        const data = (await res.json()) as { success?: boolean; message?: string; error?: string };
        if (!res.ok || !data.success) {
          setUndoError(data.error ?? "Unable to undo changes.");
          return;
        }
        setUndoneMap((prev) => ({
          ...prev,
          [toolCallId]: data.message ?? "Changes undone.",
        }));
        router.refresh();
      } catch {
        setUndoError("Network error while undoing changes.");
      } finally {
        setUndoingId(null);
      }
    },
    [router, undoingId]
  );

  // Hydrate saved sessions and last active session on mount
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const sessions = loadSavedSessions();
    setSavedSessions(sessions);
    const activeId = window.localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
    if (activeId) {
      const match = sessions.find((s) => s.id === activeId);
      if (match && match.messages.length > 0) {
        setSessionId(match.id);
        setMessages(match.messages);
      }
    }
  }, [setMessages]);

  // Persist current session whenever messages update
  useEffect(() => {
    if (!hydratedRef.current || messages.length === 0) return;
    const updatedRecord: ChatSessionRecord = {
      id: sessionId,
      title: deriveSessionTitle(messages),
      updatedAt: new Date().toISOString(),
      messages,
    };
    setSavedSessions((prev) => {
      const next = [
        updatedRecord,
        ...prev.filter((s) => s.id !== sessionId),
      ].slice(0, MAX_SAVED_SESSIONS);
      saveSessionsToStorage(next);
      return next;
    });
    try {
      window.localStorage.setItem(STORAGE_ACTIVE_ID_KEY, sessionId);
    } catch {
      // Ignore storage errors
    }
  }, [messages, sessionId]);

  const handleNewChat = useCallback(() => {
    if (isBusy) stop();
    clearError();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    const nextId = createSessionId();
    setSessionId(nextId);
    setMessages([]);
    setInputText("");
    setShowHistory(false);
    handledToolCallsRef.current.clear();
    try {
      window.localStorage.setItem(STORAGE_ACTIVE_ID_KEY, nextId);
    } catch {
      // Ignore storage errors
    }
  }, [clearError, isBusy, setMessages, stop]);

  const handleSelectSession = useCallback(
    (record: ChatSessionRecord) => {
      if (isBusy) stop();
      clearError();
      setSessionId(record.id);
      setMessages(record.messages);
      setShowHistory(false);
      handledToolCallsRef.current.clear();
      try {
        window.localStorage.setItem(STORAGE_ACTIVE_ID_KEY, record.id);
      } catch {
        // Ignore storage errors
      }
    },
    [clearError, isBusy, setMessages, stop]
  );

  const handleDeleteSession = useCallback(
    (idToDelete: string) => {
      setSavedSessions((prev) => {
        const next = prev.filter((s) => s.id !== idToDelete);
        saveSessionsToStorage(next);
        return next;
      });
      if (idToDelete === sessionId) {
        const nextId = createSessionId();
        setSessionId(nextId);
        setMessages([]);
        clearError();
      }
    },
    [clearError, sessionId, setMessages]
  );

  const handleClearAllHistory = useCallback(() => {
    setSavedSessions([]);
    saveSessionsToStorage([]);
    const nextId = createSessionId();
    setSessionId(nextId);
    setMessages([]);
    clearError();
    setShowHistory(false);
  }, [clearError, setMessages]);

  const handleVoiceOrTextSubmit = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text || isBusy) return;

      const normalized = text.toLowerCase().replace(/[.!?,]/g, "").trim();
      if (pendingApproval?.approval?.id) {
        if (CONFIRM_PHRASES.has(normalized)) {
          setShowModifyInput(false);
          setModifyPrompt("");
          void addToolApprovalResponse({
            id: pendingApproval.approval.id,
            approved: true,
          });
          setInputText("");
          return;
        }
        if (CANCEL_PHRASES.has(normalized)) {
          setShowModifyInput(false);
          setModifyPrompt("");
          void addToolApprovalResponse({
            id: pendingApproval.approval.id,
            approved: false,
            reason: "Cancelled by user",
          });
          setInputText("");
          return;
        }
        // Any other prompt while an approval card is pending modifies the proposal
        setShowModifyInput(false);
        setModifyPrompt("");
        void addToolApprovalResponse({
          id: pendingApproval.approval.id,
          approved: false,
          reason: `Modify as requested: ${text}`,
        });
        setInputText("");
        return;
      }

      if (UNDO_PHRASES.has(normalized) && latestUndoable) {
        void handleUndo(latestUndoable.toolCallId, latestUndoable.undoPayload);
        setInputText("");
        return;
      }

      setShowHistory(false);
      setUndoError(null);
      clearError();
      void sendMessage({ text });
      setInputText("");
    },
    [
      addToolApprovalResponse,
      clearError,
      handleUndo,
      isBusy,
      latestUndoable,
      pendingApproval,
      sendMessage,
    ]
  );

  const {
    supported: speechSupported,
    isListening,
    interimTranscript,
    error: speechError,
    toggleListening,
  } = useSpeechRecognition({
    onFinalTranscript: handleVoiceOrTextSubmit,
  });

  // Handle navigation tool outputs & refresh page after mutation tool outputs
  useEffect(() => {
    for (const msg of messages) {
      if (msg.role !== "assistant") continue;
      for (const part of msg.parts as ToolPartLike[]) {
        if (part.state !== "output-available" || !part.toolCallId) continue;
        if (handledToolCallsRef.current.has(part.toolCallId)) continue;
        handledToolCallsRef.current.add(part.toolCallId);

        if (part.type === "tool-navigateToPage" && part.output?.navigateTo) {
          router.push(String(part.output.navigateTo));
        } else if (
          part.type === "tool-addStudentsToDrive" ||
          part.type === "tool-updateRoundResults" ||
          part.type === "tool-updateStudentStatus"
        ) {
          router.refresh();
        }
      }
    }
  }, [messages, router]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!showHistory) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isBusy, showHistory]);

  // Optional Text-to-Speech when assistant finishes a reply
  useEffect(() => {
    if (!speakReplies || isBusy) return;
    const last = messages[messages.length - 1];
    if (!last || last.role !== "assistant" || last.id === lastSpokenMessageIdRef.current) {
      return;
    }
    const text = last.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join(" ")
      .trim();
    if (text) {
      lastSpokenMessageIdRef.current = last.id;
      speakText(text);
    }
  }, [isBusy, messages, speakReplies]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-center gap-1.5 sm:bottom-6 sm:right-6">
        <SheetTrigger
          render={
            <button
              type="button"
              suppressHydrationWarning
              aria-label="Open Placement Coach chatbot"
              className="group relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#7367f0] to-[#5e50ee] text-white shadow-lg shadow-[#7367f0]/35 ring-2 ring-white transition-all duration-200 hover:scale-105 hover:shadow-xl hover:shadow-[#7367f0]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7367f0] focus-visible:ring-offset-2 active:scale-95"
            />
          }
        >
          <BotMessageSquare
            className="h-6 w-6 transition-transform duration-200 group-hover:-rotate-6"
            aria-hidden="true"
          />
          <span
            className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-white"
            aria-hidden="true"
          />
        </SheetTrigger>
        <span className="pointer-events-none select-none rounded-full border border-[#7367f0]/20 bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold tracking-tight text-[#5e50ee] shadow-sm backdrop-blur-xs">
          Placement Coach
        </span>
      </div>

      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border px-4 py-3 pr-11">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#7367f0] to-[#5e50ee] text-white shadow-xs">
                <BotMessageSquare className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <SheetTitle className="truncate text-sm font-bold">
                  Placement Coach
                </SheetTitle>
                <SheetDescription className="truncate text-xs">
                  Ask about eliminations, remarks &amp; prep
                </SheetDescription>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant={showHistory ? "secondary" : "ghost"}
                size="icon"
                onClick={() => setShowHistory((prev) => !prev)}
                aria-label="Chat history"
                title="Chat history"
                className="h-8 w-8 rounded-full"
              >
                <History className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleNewChat}
                aria-label="Refresh / New chat"
                title="Refresh / New chat"
                className="h-8 w-8 rounded-full"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setSpeakReplies((prev) => {
                    if (prev && typeof window !== "undefined" && "speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                    return !prev;
                  });
                }}
                aria-label={speakReplies ? "Mute voice replies" : "Speak replies aloud"}
                title={speakReplies ? "Voice replies ON" : "Voice replies OFF"}
                className="h-8 w-8 rounded-full"
              >
                {speakReplies ? (
                  <Volume2 className="h-4 w-4 text-[#7367f0]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </div>
          </div>
        </SheetHeader>

        {showHistory ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2.5">
              <span className="text-xs font-semibold text-foreground">
                Recent Conversations ({savedSessions.length})
              </span>
              {savedSessions.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllHistory}
                  className="text-xs font-medium text-destructive hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {savedSessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No saved chat history yet.
                </div>
              ) : (
                savedSessions.map((item) => {
                  const isActive = item.id === sessionId;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "group flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors",
                        isActive
                          ? "border-[#7367f0]/50 bg-[#7367f0]/5"
                          : "border-border hover:bg-muted/50"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSession(item)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7367f0]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {item.messages.length} msg(s) •{" "}
                            {formatRelativeTime(item.updatedAt)}
                          </p>
                        </div>
                      </button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteSession(item.id)}
                        aria-label="Delete conversation"
                        className="h-7 w-7 shrink-0 rounded-full text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && (
              <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/30 p-4">
                <p className="text-xs font-medium text-foreground">
                  Try tapping the mic and saying:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleVoiceOrTextSubmit(prompt)}
                      className="rounded-lg border border-border bg-background px-2.5 py-1 text-left text-xs text-muted-foreground transition-colors hover:border-[#7367f0]/40 hover:text-foreground"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Example: &ldquo;Add Rahul and Priya to the TCS drive&rdquo; or
                  &ldquo;Mark 22CS001 as shortlisted in Round 2&rdquo;.
                </p>
              </div>
            )}

            {messages.map((message) => {
              const isUser = message.role === "user";
              return (
                <div
                  key={message.id}
                  className={cn(
                    "flex flex-col gap-2",
                    isUser ? "items-end" : "items-start"
                  )}
                >
                  {message.parts.map((rawPart, index) => {
                    const part = rawPart as ToolPartLike & { text?: string };

                    if (part.type === "text" && part.text) {
                      return (
                        <div
                          key={`${message.id}-text-${index}`}
                          className={cn(
                            "max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-xs leading-relaxed",
                            isUser
                              ? "bg-[#7367f0] text-white"
                              : "border border-border bg-muted/50 text-foreground"
                          )}
                        >
                          {part.text}
                        </div>
                      );
                    }

                    if (!part.type.startsWith("tool-")) return null;

                    const toolName = part.type.replace(/^tool-/, "");

                    if (
                      part.state === "approval-requested" &&
                      part.approval &&
                      !part.approval.isAutomatic
                    ) {
                      const summary = formatApprovalSummary(part);
                      return (
                        <div
                          key={part.toolCallId ?? index}
                          className="w-full rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs dark:border-amber-800 dark:bg-amber-950/30"
                        >
                          <p className="font-semibold text-amber-950 dark:text-amber-200">
                            {summary.title}
                          </p>
                          {summary.details.map((line, i) => (
                            <p
                              key={i}
                              className="mt-1 text-amber-900/85 dark:text-amber-300/90"
                            >
                              {line}
                            </p>
                          ))}
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                setShowModifyInput(false);
                                setModifyPrompt("");
                                void addToolApprovalResponse({
                                  id: part.approval!.id,
                                  approved: true,
                                });
                              }}
                              className="h-7 gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Confirm
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setShowModifyInput((prev) => !prev)}
                              className="h-7 gap-1 rounded-lg px-2.5 text-xs"
                            >
                              <Pencil className="h-3 w-3" />
                              Change
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setShowModifyInput(false);
                                setModifyPrompt("");
                                void addToolApprovalResponse({
                                  id: part.approval!.id,
                                  approved: false,
                                  reason: "Cancelled by user",
                                });
                              }}
                              className="h-7 gap-1 rounded-lg px-2.5 text-xs"
                            >
                              <X className="h-3.5 w-3.5" />
                              Cancel
                            </Button>
                          </div>
                          {showModifyInput && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const trimmed = modifyPrompt.trim();
                                if (!trimmed) return;
                                setShowModifyInput(false);
                                setModifyPrompt("");
                                void addToolApprovalResponse({
                                  id: part.approval!.id,
                                  approved: false,
                                  reason: `Modify as requested: ${trimmed}`,
                                });
                              }}
                              className="mt-2 flex items-center gap-1.5"
                            >
                              <Input
                                value={modifyPrompt}
                                onChange={(e) => setModifyPrompt(e.target.value)}
                                placeholder="e.g. Change to Eliminated, or add Priya..."
                                className="h-7 bg-background text-xs"
                                autoFocus
                              />
                              <Button
                                type="submit"
                                size="sm"
                                disabled={!modifyPrompt.trim()}
                                className="h-7 rounded-lg bg-[#7367f0] px-2.5 text-xs text-white hover:bg-[#6256e5]"
                              >
                                Apply
                              </Button>
                            </form>
                          )}
                          <p className="mt-1.5 text-[10px] text-amber-800/80 dark:text-amber-300/70">
                            Speak &ldquo;confirm&rdquo;, &ldquo;cancel&rdquo;, or say what to change
                          </p>
                        </div>
                      );
                    }

                    if (
                      part.state === "output-available" &&
                      part.toolCallId &&
                      part.output?.success &&
                      part.output?.undoPayload
                    ) {
                      const undoneMsg = undoneMap[part.toolCallId];
                      const isUndoing = undoingId === part.toolCallId;
                      return (
                        <div
                          key={part.toolCallId}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
                            undoneMsg
                              ? "border-border bg-muted/40 text-muted-foreground"
                              : "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
                          )}
                        >
                          <span className="truncate font-medium">
                            {undoneMsg ? `Undone: ${undoneMsg}` : "Changes saved"}
                          </span>
                          {!undoneMsg && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={Boolean(undoingId)}
                              onClick={() =>
                                void handleUndo(part.toolCallId!, part.output!.undoPayload)
                              }
                              className="h-7 shrink-0 gap-1 rounded-lg bg-background px-2.5 text-xs text-foreground hover:bg-muted"
                            >
                              {isUndoing ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Undo2 className="h-3 w-3" />
                              )}
                              Undo
                            </Button>
                          )}
                        </div>
                      );
                    }

                    if (
                      part.state === "input-streaming" ||
                      part.state === "input-available"
                    ) {
                      return (
                        <Badge
                          key={part.toolCallId ?? index}
                          variant="secondary"
                          className="gap-1.5 text-[11px] font-normal"
                        >
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Running {toolName}...
                        </Badge>
                      );
                    }

                    return null;
                  })}
                </div>
              );
            })}

            {isBusy && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7367f0]" />
                Thinking...
              </div>
            )}

            {(error || speechError || undoError) && (
              <div className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <p>{speechError ?? undoError ?? error?.message ?? "Something went wrong."}</p>
                {error && messages.length > 0 && !isBusy && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      clearError();
                      void regenerate();
                    }}
                    className="h-7 gap-1.5 rounded-lg border-destructive/30 bg-background px-2.5 text-xs text-foreground hover:bg-muted"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry
                  </Button>
                )}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>
        )}

        <div className="border-t border-border bg-background p-3">
          {isListening && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-[#7367f0]/10 px-3 py-1.5 text-xs text-[#7367f0]">
              <span className="truncate font-medium">
                {interimTranscript || "Listening... speak now"}
              </span>
              <span className="ml-2 h-2 w-2 shrink-0 animate-ping rounded-full bg-rose-500" />
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleVoiceOrTextSubmit(inputText);
            }}
            className="flex items-center gap-2"
          >
            <Button
              type="button"
              size="icon"
              variant={isListening ? "destructive" : "outline"}
              disabled={!speechSupported || isBusy}
              onClick={toggleListening}
              aria-label={isListening ? "Stop listening" : "Start voice command"}
              title={
                speechSupported
                  ? isListening
                    ? "Stop listening"
                    : "Speak command"
                  : "Speech recognition requires Chrome or Edge"
              }
              className={cn(
                "h-9 w-9 shrink-0 rounded-full",
                isListening && "ring-2 ring-rose-400 ring-offset-1"
              )}
            >
              {isListening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </Button>

            <Input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                pendingApproval
                  ? 'Say "confirm", "cancel", or type changes...'
                  : "Speak or type a command..."
              }
              disabled={isBusy}
              className="h-9 text-xs"
            />

            <Button
              type="submit"
              size="icon"
              disabled={!inputText.trim() || isBusy}
              aria-label="Send command"
              className="h-9 w-9 shrink-0 rounded-full bg-[#7367f0] text-white hover:bg-[#6256e5]"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
