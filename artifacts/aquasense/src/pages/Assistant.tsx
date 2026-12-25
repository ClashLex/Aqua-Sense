import { useState, useRef, useEffect } from "react";
import {
  KeyIcon as KeyRound,
  TrashIcon as Trash2,
  StopIcon as Square,
  SendUpIcon as ArrowUp,
  SpinnerIcon as Loader2,
  AlertCircleIcon as AlertCircle,
} from "@/components/icons/AquaIcons";
import { useSensorData } from "../hooks/useSensorData";
import { play } from "tonette";
import { overallScore } from "../utils/score";
import {
  streamChat, buildSensorContext, buildSystemPrompt, ensureAIBackendChecked,
  isAIConfigured, isKeySetupError, getAIModel, getAIProvider, ChatMessage,
  getCustomApiKey, setCustomApiKey,
} from "../lib/ai-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isError?: boolean;
  isKeyError?: boolean;
}

const STARTER_PROMPTS = [
  "Is this water safe to drink?",
  "What is causing high turbidity?",
  "Explain the current pH readings",
  "Summarize temperature and dissolved oxygen trends",
];

const ENV_SNIPPET = `AI_API_KEY=sk-or-v1-your-key
VITE_AI_BASE_URL=https://openrouter.ai/api/v1
VITE_AI_MODEL=google/gemini-2.5-flash:free`;

const STORAGE_KEY = "aquasense-chat-history";

function loadHistory(): Message[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw).map((m: Message) => ({ ...m, timestamp: new Date(m.timestamp) })) : [];
  } catch {
    return [];
  }
}

export function Assistant() {
  const { currentReadings } = useSensorData();
  const [messages, setMessages] = useState<Message[]>(loadHistory);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [customKeyInput, setCustomKeyInput] = useState(getCustomApiKey);
  const [configured, setConfigured] = useState(isAIConfigured);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const score = overallScore(currentReadings);
  const stations = Object.values(currentReadings);
  const onlineStations = stations.filter((s) => !s.offline).length;
  const hasCustomKey = getCustomApiKey().length > 0;
  const modelShort = getAIModel().split("/").pop() || getAIModel();

  useEffect(() => {
    let active = true;
    ensureAIBackendChecked().then((ok) => active && setConfigured(ok));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-50))); } catch { /* ignore */ }
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input]);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleSaveKey = (reload = false) => {
    const trimmed = customKeyInput.trim();
    setCustomApiKey(trimmed);
    setShowKeyConfig(false);
    if (trimmed) {
      setConfigured(true);
      if (reload) window.location.reload();
    } else {
      ensureAIBackendChecked().then(setConfigured);
    }
  };

  const handleClearKey = () => {
    setCustomApiKey("");
    setCustomKeyInput("");
    setShowKeyConfig(false);
    ensureAIBackendChecked().then(setConfigured);
  };

  const handleSend = async (text?: string) => {
    const question = (text ?? input).trim();
    if (!question || streaming || !configured) return;

    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "user", content: question, timestamp: new Date() }]);
    setInput("");
    setStreaming(true);

    const ctx = buildSensorContext(currentReadings, overallScore(currentReadings));
    const apiMessages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(ctx) },
      ...messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: question },
    ];

    let reply = "";
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [...prev, { id: assistantId, role: "assistant", content: "", timestamp: new Date() }]);

    const abort = new AbortController();
    abortRef.current = abort;

    await streamChat(apiMessages, {
      onToken: (token) => {
        reply += token;
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: reply } : m)));
      },
      onDone: () => { setStreaming(false); abortRef.current = null; play("info", { gain: 0.65 }); },
      onError: (err) => {
        const keyIssue = isKeySetupError(err.message);
        reply = reply || `Error: ${err.message}`;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: reply, isError: true, isKeyError: keyIssue } : m)),
        );
        setStreaming(false);
        abortRef.current = null;
        play("failure", { gain: 0.65 });
        if (keyIssue) setShowKeyConfig(true);
      },
    }, abort.signal);
  };

  const clearChat = () => {
    if (streaming) handleStop();
    setMessages([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className="h-[calc(100dvh-9.5rem)] md:h-[calc(100dvh-6.25rem)] min-h-[360px] flex flex-col max-w-3xl mx-auto" data-testid="assistant-page">
      <header className="bg-[var(--surface)] border border-[var(--line)] rounded-lg px-3.5 py-2.5 mb-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <span className="font-mono text-xs text-[var(--fg)] truncate">{getAIProvider()} / {modelShort}</span>
          <span className="font-mono tabular-nums text-xs text-[var(--fg-muted)]">
            WQI {score}/100 · {onlineStations}/{stations.length} stations
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button" variant="outline" size="sm" data-testid="key-config-btn"
            onClick={() => { setCustomKeyInput(getCustomApiKey()); setShowKeyConfig(true); }}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>API key</span>
            {hasCustomKey && <span className="w-1.5 h-1.5 rounded-full bg-[var(--safe)]" />}
          </Button>
          {messages.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={clearChat} data-sound="delete" data-testid="clear-chat-btn">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </Button>
          )}
        </div>
      </header>

      <Dialog open={showKeyConfig} onOpenChange={setShowKeyConfig}>
        <DialogContent className="sm:max-w-md bg-[var(--surface)] border border-[var(--line)] rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-base">OpenRouter API key</DialogTitle>
            <DialogDescription className="text-xs text-[var(--fg-muted)]">
              Saved in browser localStorage. Model: <code className="font-mono text-[var(--fg-secondary)]">{getAIModel()}</code>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-1">
            <Input
              id="openrouter-api-key" type="password" placeholder="sk-or-v1-..." value={customKeyInput}
              onChange={(e) => setCustomKeyInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleSaveKey(false))}
              className="font-mono text-xs"
            />
            <p className="text-xs text-[var(--fg-muted)]">
              Create a key at <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer" className="underline text-[var(--accent)]">openrouter.ai/keys</a>.
            </p>
          </div>
          <DialogFooter className="gap-2">
            {hasCustomKey && <Button type="button" variant="outline" size="sm" data-sound="delete" onClick={handleClearKey}>Clear key</Button>}
            <Button type="button" variant="outline" size="sm" onClick={() => setShowKeyConfig(false)}>Cancel</Button>
            <Button type="button" size="sm" data-sound="success" onClick={() => handleSaveKey(false)} disabled={!customKeyInput.trim()}>Save key</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-1 pb-4 space-y-4" data-testid="chat-messages">
        {!configured && (
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 max-w-lg mx-auto my-8 space-y-4">
            <div className="space-y-1">
              <h1 className="text-base font-semibold">AI backend not configured</h1>
              <p className="text-xs text-[var(--fg-muted)]">
                Set <code className="font-mono">AI_API_KEY</code> in <code className="font-mono">.env</code> or save a browser key below.
              </p>
            </div>
            <pre className="bg-zinc-950 text-zinc-100 rounded-md p-3 font-mono text-xs overflow-x-auto">{ENV_SNIPPET}</pre>
            <div className="flex gap-2">
              <Input
                type="password" placeholder="sk-or-v1-..." value={customKeyInput}
                onChange={(e) => setCustomKeyInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleSaveKey(true))}
                className="font-mono text-xs"
              />
              <Button type="button" size="sm" onClick={() => handleSaveKey(true)} disabled={!customKeyInput.trim()}>Save key</Button>
            </div>
          </div>
        )}

        {messages.length === 0 && configured && (
          <div className="max-w-xl mx-auto pt-10 space-y-5">
            <div className="space-y-2">
              <h1 className="text-xl font-normal">Water quality assistant</h1>
              <p className="text-sm text-[var(--fg-muted)]">
                Live telemetry from {stations.length} stations is attached to every message.
              </p>
              <blockquote className="border-l-2 border-[var(--accent)] pl-3 py-0.5 text-xs italic text-[var(--fg-muted)]">
                “This is hardcoded since it&apos;s a demo website.”
              </blockquote>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt} type="button" disabled={streaming} onClick={() => handleSend(prompt)}
                  data-testid={`quick-prompt-${prompt.slice(0, 20).toLowerCase().replace(/\s+/g, "-")}`}
                  className="bg-[var(--surface)] border border-[var(--line)] rounded-lg px-3.5 py-2.5 text-left text-sm text-[var(--fg)] hover:bg-[var(--surface-subtle)] hover:border-[var(--line-strong)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => {
          const isUser = msg.role === "user";
          const isStreamingThis = streaming && idx === messages.length - 1 && !isUser;
          const showKeyCta = !isUser && (msg.isKeyError || isKeySetupError(msg.content));
          const time = msg.timestamp instanceof Date && !Number.isNaN(msg.timestamp.getTime())
            ? msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

          return isUser ? (
            <div key={msg.id} className="flex flex-col items-end">
              <div className="bg-[var(--surface-subtle)] border border-[var(--line)] rounded-lg px-3.5 py-2 text-sm text-[var(--fg)] max-w-[82%] whitespace-pre-wrap break-words">
                {msg.content}
              </div>
              {time && <span className="font-mono tabular-nums text-[11px] text-[var(--fg-muted)] mt-1">{time}</span>}
            </div>
          ) : (
            <div key={msg.id} className="space-y-1.5 max-w-[92%]">
              <div className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${msg.isError ? "bg-[var(--danger-soft)] border border-[var(--danger)]/30 text-[var(--danger)] rounded-lg px-3.5 py-2.5" : "text-[var(--fg)]"}`}>
                {msg.content ? (
                  <>
                    {msg.content}
                    {isStreamingThis && <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[var(--accent)] animate-pulse" />}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-2 text-xs text-[var(--fg-muted)]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Reading station data...
                  </span>
                )}
                {showKeyCta && (
                  <div className="mt-2.5 pt-2.5 border-t border-[var(--line)] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-secondary)]">
                      <AlertCircle className="w-3.5 h-3.5" />
                      API key required
                    </span>
                    <Button type="button" size="sm" onClick={() => { setCustomKeyInput(getCustomApiKey()); setShowKeyConfig(true); }}>
                      Configure key
                    </Button>
                  </div>
                )}
              </div>
              {time && <span className="block font-mono tabular-nums text-[11px] text-[var(--fg-muted)]">{time}</span>}
            </div>
          );
        })}
      </div>

      <div className="pt-2 shrink-0">
        <div className="bg-[var(--surface)] border border-[var(--line)] focus-within:border-[var(--line-strong)] rounded-lg p-2 flex items-end gap-2">
          <textarea
            ref={inputRef} value={input} rows={1} disabled={!configured || streaming} data-testid="chat-input"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
            placeholder={configured ? "Ask about water safety, anomalies, or trends..." : "Configure an API key to send messages"}
            className="flex-1 resize-none bg-transparent text-sm px-2 py-1.5 outline-none text-[var(--fg)] placeholder:text-[var(--fg-muted)] disabled:cursor-not-allowed max-h-32"
          />
          {streaming ? (
            <Button type="button" variant="outline" size="sm" onClick={handleStop} aria-label="Stop generating" data-testid="send-message-btn">
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={() => handleSend()} disabled={!configured || !input.trim()} aria-label="Send message" data-testid="send-message-btn">
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Send</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
