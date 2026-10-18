const API_BASE = import.meta.env.VITE_AI_BASE_URL || "https://openrouter.ai/api/v1";
const MODEL = import.meta.env.VITE_AI_MODEL || "google/gemini-2.5-flash:free";

// NOTE: no API key is ever read from the build environment here. The server
// (Vite dev middleware / Cloudflare Worker) holds the key and proxies
// /api/chat. Users on static hosting can supply their own key via the UI,
// which is stored in localStorage and used for direct browser calls.

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

const CUSTOM_KEY_STORAGE = "aquasense-custom-api-key";

export function getCustomApiKey(): string {
  try {
    return localStorage.getItem(CUSTOM_KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export function setCustomApiKey(key: string) {
  try {
    if (key) {
      localStorage.setItem(CUSTOM_KEY_STORAGE, key);
    } else {
      localStorage.removeItem(CUSTOM_KEY_STORAGE);
    }
  } catch {
    // ignore
  }
}

// ─── Backend availability ────────────────────────────────────────────────────
//
// Whether /api/chat exists depends on the deployment: it is always present in
// dev (Vite middleware) and on Cloudflare (Worker), but missing on plain static
// hosting. Probe once per page load so the UI can offer the custom-key setup
// instead of failing every request with a 404.

type BackendStatus = "unknown" | "available" | "missing";

let backendStatus: BackendStatus = import.meta.env.DEV ? "available" : "unknown";
let backendProbe: Promise<BackendStatus> | null = null;

async function probeBackend(): Promise<BackendStatus> {
  if (backendStatus !== "unknown") return backendStatus;
  if (!backendProbe) {
    backendProbe = (async () => {
      try {
        const response = await fetch("/api/chat", { method: "GET" });
        const contentType = response.headers.get("content-type") || "";
        // The Worker and dev middleware answer non-POST requests with 405;
        // a static host answers 404 or an HTML fallback page (SPA rewrites).
        const exists = response.status !== 404 && !contentType.includes("text/html");
        backendStatus = exists ? "available" : "missing";
      } catch {
        backendStatus = "missing";
      }
      return backendStatus;
    })();
    return backendProbe;
  }
  return backendProbe;
}

export function isAIConfigured(): boolean {
  return getCustomApiKey().length > 0 || backendStatus !== "missing";
}

/** Probes the proxy once per page load and reports whether AI chat can run. */
export async function ensureAIBackendChecked(): Promise<boolean> {
  if (getCustomApiKey().length > 0) return true;
  await probeBackend();
  return isAIConfigured();
}

export function getAIModel(): string {
  return MODEL;
}

export function getAIProvider(): string {
  if (API_BASE.includes("openrouter")) return "OpenRouter";
  return "Custom";
}

/** True when an error means the user should (re)configure an API key. */
export function isKeySetupError(message: string): boolean {
  if (/api key|not configured|not available|unauthorized/i.test(message)) return true;
  return /API error (401|403|404|500)/.test(message);
}

// ─── Streaming chat ──────────────────────────────────────────────────────────

function describeApiError(status: number, body: string): string {
  let detail = "";
  try {
    const parsed = JSON.parse(body);
    if (parsed && typeof parsed.error === "string") detail = parsed.error;
    else if (parsed && typeof parsed.message === "string") detail = parsed.message;
  } catch {
    detail = body.trim().slice(0, 200);
  }
  if (!detail) {
    detail =
      status === 404
        ? "AI backend not available on this deployment."
        : "The AI provider rejected the request.";
  }
  return `API error ${status}: ${detail}`;
}

export async function streamChat(
  messages: ChatMessage[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const customKey = getCustomApiKey();
  const isDirect = customKey.length > 0;
  const endpoint = isDirect ? `${API_BASE}/chat/completions` : "/api/chat";

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (isDirect) {
    headers["Authorization"] = `Bearer ${customKey}`;
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: MODEL,
        messages,
        stream: true,
        max_tokens: 1024,
        temperature: 0.7,
      }),
      signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      callbacks.onError(new Error(describeApiError(response.status, text)));
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      callbacks.onError(new Error("No response body"));
      return;
    }

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data: ")) continue;
        const data = trimmed.slice(6);
        if (data === "[DONE]") {
          callbacks.onDone();
          return;
        }
        try {
          const parsed = JSON.parse(data);
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) callbacks.onToken(delta);
        } catch {
          // skip malformed JSON lines
        }
      }
    }
    callbacks.onDone();
  } catch (err) {
    if ((err as Error).name === "AbortError") return;
    callbacks.onError(err as Error);
  }
}

// ─── Prompt building ─────────────────────────────────────────────────────────

export function buildSensorContext(
  currentReadings: Record<string, { pH: { value: number; status: string }; Turbidity: { value: number; status: string }; Temperature: { value: number; status: string }; DO: { value: number; status: string }; TDS: { value: number; status: string }; offline: boolean }>,
  score: number,
): string {
  const lines: string[] = ["Current sensor readings:"];

  for (const [name, snap] of Object.entries(currentReadings)) {
    if (snap.offline) {
      lines.push(`- ${name}: OFFLINE`);
      continue;
    }
    lines.push(
      `- ${name}: pH ${snap.pH.value} (${snap.pH.status}), ` +
        `Turbidity ${snap.Turbidity.value} NTU (${snap.Turbidity.status}), ` +
        `Temp ${snap.Temperature.value}°C (${snap.Temperature.status}), ` +
        `DO ${snap.DO.value} mg/L (${snap.DO.status}), ` +
        `TDS ${snap.TDS.value} ppm (${snap.TDS.status})`,
    );
  }
  lines.push(`Overall Water Quality Score: ${score}/100 (average across online sensors)`);
  return lines.join("\n");
}

export function buildSystemPrompt(sensorContext: string): string {
  return `You are AquaSense AI, an expert water quality assistant embedded in a real-time monitoring platform.

Your role:
- Answer questions about water quality, safety, and the sensor data shown
- Explain what metric readings mean in plain language
- Give actionable safety advice when readings are in WARNING or DANGER ranges
- Be concise (2-4 sentences unless asked for detail)
- If a user asks about a specific sensor, focus on that one
- If readings show danger, always prioritize safety advice first

Thresholds for reference:
- pH: Safe 6.5-8.5, Warning 6.0-6.5 or 8.5-9.0, Danger <6.0 or >9.0
- Turbidity: Safe <4 NTU, Warning 4-10, Danger >10
- Temperature: Safe 15-25°C, Warning 25-35, Danger >35
- Dissolved Oxygen: Safe >6 mg/L, Warning 4-6, Danger <4
- TDS: Safe <500 ppm, Warning 500-1000, Danger >1000

${sensorContext}`;
}
