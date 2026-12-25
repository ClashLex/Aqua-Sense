import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import {
  CloseIcon as X,
  SendUpIcon as ArrowUp,
  StopIcon as Square,
  SpinnerIcon as Loader2,
} from "@/components/icons/AquaIcons";
import { useSensorData } from "../hooks/useSensorData";
import { play } from "tonette";
import { overallScore } from "../utils/score";
import {
  streamChat, buildSensorContext, buildSystemPrompt, ensureAIBackendChecked,
  isAIConfigured, isKeySetupError, ChatMessage, getCustomApiKey, setCustomApiKey,
} from "../lib/ai-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassButton, GlassSurface } from "liquidui/react";

const QUICK_QUESTIONS = [
  "Is the water safe right now?",
  "Any sensor anomalies?",
  "Summarize pH and turbidity",
];

export function CopilotChat() {
  const [location] = useLocation();
  const { currentReadings } = useSensorData();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<{ id: string; role: "user" | "assistant"; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [keyError, setKeyError] = useState(false);
  const [customKeyInput, setCustomKeyInput] = useState(getCustomApiKey);
  const [configured, setConfigured] = useState(isAIConfigured);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const score = overallScore(currentReadings);

  useEffect(() => {
    let active = true;
    ensureAIBackendChecked().then((ok) => active && setConfigured(ok));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  if (location === "/assistant" || location.startsWith("/assistant/")) return null;

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleSend = async (text?: string) => {
    const question = (text ?? input).trim();
    if (!question || streaming || !configured) return;

    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "user", content: question }]);
    setInput("");
    setStreaming(true);

    const ctx = buildSensorContext(currentReadings, overallScore(currentReadings));
    const apiMessages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(ctx) + "\n\nKeep responses concise (2-4 sentences max)." },
      ...messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: question },
    ];

    let reply = "";
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [...prev, { id: assistantId, role: "assistant", content: "" }]);

    const abort = new AbortController();
    abortRef.current = abort;

    await streamChat(apiMessages, {
      onToken: (token) => {
        reply += token;
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: reply } : m)));
      },
      onDone: () => { setStreaming(false); abortRef.current = null; play("info", { gain: 0.65 }); },
      onError: (err) => {
        reply = reply || `Error: ${err.message}`;
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: reply } : m)));
        setStreaming(false);
        abortRef.current = null;
        play("failure", { gain: 0.65 });
        if (isKeySetupError(err.message)) setKeyError(true);
      },
    }, abort.signal);
  };

  const handleSaveKey = () => {
    const trimmed = customKeyInput.trim();
    if (!trimmed) return;
    setCustomApiKey(trimmed);
    setConfigured(true);
    setKeyError(false);
    setMessages([]);
    window.location.reload();
  };

  const keyInputRow = (
    <div className="flex gap-1.5">
      <Input
        type="password" placeholder="sk-or-v1-..." value={customKeyInput}
        onChange={(e) => setCustomKeyInput(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleSaveKey())}
        className="h-8 font-mono text-xs"
      />
      <Button type="button" size="sm" onClick={handleSaveKey} disabled={!customKeyInput.trim()}>Save</Button>
    </div>
  );

  return (
    <>
      <GlassButton
        type="button"
        variant={open ? "plain" : "prominent"}
        radius="capsule"
        onClick={() => {
          play("open", open ? { transpose: -5 } : undefined);
          setOpen((p) => !p);
        }}
        data-sound="none"
        aria-label={open ? "Close AI chat" : "Open AI chat"}
        data-testid="copilot-fab"
        className="hidden md:inline-flex fixed bottom-5 right-5 z-50 h-9 px-4 text-sm font-medium"
      >
        {open ? "Close" : "Assistant"}
      </GlassButton>

      {open && (
        <GlassSurface
          radius={20}
          floating
          className="fixed bottom-32 md:bottom-16 right-5 z-50 w-[360px] max-w-[calc(100vw-2rem)] h-[480px] flex flex-col overflow-hidden"
          data-testid="copilot-panel"
        >
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--line)] shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold text-[var(--fg)]">Assistant</span>
              <span className="font-mono tabular-nums text-xs text-[var(--fg-muted)]">WQI {score}/100</span>
            </div>
            <button
              type="button" onClick={() => setOpen(false)} aria-label="Close panel"
              className="p-1 rounded text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {!configured ? (
            <div className="flex-1 flex flex-col justify-center px-4 space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--fg)]">API key required</p>
                <p className="text-xs text-[var(--fg-muted)]">Enter an OpenRouter key to query live station telemetry.</p>
              </div>
              {keyInputRow}
            </div>
          ) : (
            <>
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3">
                {messages.length === 0 && (
                  <div className="space-y-2 pt-3">
                    <p className="text-xs text-[var(--fg-muted)]">Ask about live readings or select a prompt:</p>
                    <div className="flex flex-col gap-1.5">
                      {QUICK_QUESTIONS.map((q) => (
                        <button
                          key={q} type="button" disabled={streaming} onClick={() => handleSend(q)}
                          className="text-left text-xs px-3 py-2 rounded-md border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-subtle)] cursor-pointer disabled:opacity-50"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={msg.role === "user"
                      ? "max-w-[84%] rounded-lg px-3 py-1.5 text-xs bg-[var(--surface-subtle)] border border-[var(--line)] text-[var(--fg)] whitespace-pre-wrap break-words"
                      : "max-w-[92%] text-xs leading-relaxed text-[var(--fg)] whitespace-pre-wrap break-words"
                    }>
                      {msg.content || (
                        <span className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Reading data...
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                {keyError && (
                  <div className="rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] p-2.5 space-y-2">
                    <p className="text-xs text-[var(--fg)]">OpenRouter API key required:</p>
                    {keyInputRow}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 px-3 py-2 border-t border-[var(--line)] shrink-0">
                <input
                  value={input} disabled={streaming} placeholder="Ask a question..." data-testid="copilot-input"
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
                  className="flex-1 bg-[var(--surface-subtle)] border border-[var(--line)] rounded-md px-2.5 py-1.5 text-xs text-[var(--fg)] placeholder:text-[var(--fg-muted)] outline-none focus:border-[var(--line-strong)]"
                />
                {streaming ? (
                  <Button type="button" variant="outline" size="icon" onClick={handleStop} aria-label="Stop generating" className="h-8 w-8 shrink-0" data-testid="copilot-send-btn">
                    <Square className="w-3 h-3 fill-current" />
                  </Button>
                ) : (
                  <Button type="button" size="icon" onClick={() => handleSend()} disabled={!input.trim()} aria-label="Send message" className="h-8 w-8 shrink-0" data-testid="copilot-send-btn">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </>
          )}
        </GlassSurface>
      )}
    </>
  );
}
