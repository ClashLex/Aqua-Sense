// Demo mode: Assistant and Copilot responses are hardcoded using the live
// simulated telemetry snapshot so visitors can test the UI without an API key.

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

export const DEMO_QUOTE = "“This is hardcoded since it's a demo website.”";

export function isAIConfigured(): boolean {
  return true;
}

/** Always ready in demo mode with hardcoded telemetry-aware answers. */
export async function ensureAIBackendChecked(): Promise<boolean> {
  return true;
}

export function getAIModel(): string {
  return "hardcoded-demo";
}

export function getAIProvider(): string {
  return "AquaSense Demo";
}

/** True when an error means the user should (re)configure an API key. */
export function isKeySetupError(message: string): boolean {
  if (/api key|not configured|not available|unauthorized/i.test(message)) return true;
  return /API error (401|403|404|500)/.test(message);
}

// ─── Hardcoded demo response engine ──────────────────────────────────────────

interface ParsedStation {
  name: string;
  offline: boolean;
  summary: string;
  pH?: string;
  turbidity?: string;
  temp?: string;
  doVal?: string;
  tds?: string;
  hasDanger: boolean;
  hasWarning: boolean;
}

function parseSensorContext(systemPrompt: string): {
  stations: ParsedStation[];
  score: number | null;
} {
  const stations: ParsedStation[] = [];
  const scoreMatch = systemPrompt.match(/Overall Water Quality Score:\s*(\d+)\/100/);
  const score = scoreMatch ? Number(scoreMatch[1]) : null;

  for (const line of systemPrompt.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("- ")) continue;
    const body = trimmed.slice(2);
    const colonIdx = body.indexOf(":");
    if (colonIdx < 0) continue;
    const name = body.slice(0, colonIdx).trim();
    const rest = body.slice(colonIdx + 1).trim();
    if (rest === "OFFLINE") {
      stations.push({ name, offline: true, summary: "OFFLINE", hasDanger: true, hasWarning: false });
      continue;
    }
    stations.push({
      name,
      offline: false,
      summary: rest,
      pH: rest.match(/pH\s+([\d.]+\s*\([^)]+\))/)?.[1],
      turbidity: rest.match(/Turbidity\s+([\d.]+\s*NTU\s*\([^)]+\))/)?.[1],
      temp: rest.match(/Temp\s+([\d.]+°C\s*\([^)]+\))/)?.[1],
      doVal: rest.match(/DO\s+([\d.]+\s*mg\/L\s*\([^)]+\))/)?.[1],
      tds: rest.match(/TDS\s+([\d.]+\s*ppm\s*\([^)]+\))/)?.[1],
      hasDanger: rest.includes("(DANGER)"),
      hasWarning: rest.includes("(WARNING)"),
    });
  }

  return { stations, score };
}

function buildHardcodedAnswer(question: string, systemPrompt: string): string {
  const q = question.toLowerCase();
  const { stations, score } = parseSensorContext(systemPrompt);
  const online = stations.filter((s) => !s.offline);
  const offline = stations.filter((s) => s.offline);
  const dangerStations = online.filter((s) => s.hasDanger);
  const warningStations = online.filter((s) => !s.hasDanger && s.hasWarning);
  const scoreText = score !== null ? `${score}/100` : "nominal";

  let body: string;

  if (/drink|safe|potable|quality/.test(q)) {
    if (dangerStations.length > 0) {
      body =
        `Advisory: Do not treat raw water as potable right now. Overall WQI is ${scoreText}, with critical readings at ${dangerStations.map((s) => s.name).join(", ")}. ` +
        `Inspect filtration/chlorination stages and verify turbidity and pH return to safe ranges (pH 6.5–8.5, turbidity <4 NTU) before distribution.`;
    } else if (warningStations.length > 0) {
      body =
        `Water quality is currently marginal (WQI ${scoreText}), with warning-level readings at ${warningStations.map((s) => s.name).join(", ")}. ` +
        `Standard treatment should continue while operators monitor trend stability over the next few sampling cycles.`;
    } else {
      body =
        `Yes — all ${online.length} online stations are within safe drinking-water thresholds with an overall WQI of ${scoreText}. ` +
        `pH, turbidity, dissolved oxygen, temperature, and TDS are all holding steady in their target bands.`;
    }
  } else if (/turbid|cloud|sediment|ntu/.test(q)) {
    const details = online.map((s) => `${s.name}: ${s.turbidity ?? "normal"}`).join("; ");
    body =
      `Current turbidity across online stations — ${details || "all within <4 NTU"}. ` +
      `Elevated turbidity is typically driven by storm runoff, suspended silt, or filter breakthrough; anything above 4 NTU warrants coagulation/backwash checks, and >10 NTU triggers a critical alert.`;
  } else if (/\bph\b|acid|alkal/.test(q)) {
    const details = online.map((s) => `${s.name}: ${s.pH ?? "normal"}`).join("; ");
    body =
      `Current pH readings — ${details || "within 6.5–8.5"}. ` +
      `Safe potable water sits between 6.5 and 8.5; values below 6.0 increase pipe corrosion risk, while values above 9.0 reduce disinfection efficiency.`;
  } else if (/temp|oxygen|\bdo\b|trend/.test(q)) {
    const details = online
      .map((s) => `${s.name}: Temp ${s.temp ?? "normal"}, DO ${s.doVal ?? "normal"}`)
      .join("; ");
    body =
      `Temperature & dissolved oxygen snapshot — ${details || "all within safe ranges"}. ` +
      `Warmer water holds less dissolved oxygen, so if temperatures climb above 25°C watch for DO dipping toward the 6 mg/L warning threshold.`;
  } else if (/tds|solid|mineral|ppm/.test(q)) {
    const details = online.map((s) => `${s.name}: ${s.tds ?? "normal"}`).join("; ");
    body =
      `Total Dissolved Solids (TDS) — ${details || "under 500 ppm"}. ` +
      `Readings below 500 ppm are ideal for drinking water; 500–1000 ppm indicates elevated mineral load, and >1000 ppm triggers a critical alert.`;
  } else if (/anomal|alert|crisis|danger|warn|offline|issue|problem/.test(q)) {
    if (dangerStations.length > 0 || warningStations.length > 0 || offline.length > 0) {
      const parts: string[] = [];
      if (dangerStations.length > 0) parts.push(`CRITICAL at ${dangerStations.map((s) => s.name).join(", ")}`);
      if (warningStations.length > 0) parts.push(`WARNING at ${warningStations.map((s) => s.name).join(", ")}`);
      if (offline.length > 0) parts.push(`OFFLINE: ${offline.map((s) => s.name).join(", ")}`);
      body = `Active network issues detected (${parts.join(" · ")}). Overall WQI is ${scoreText}. Check the Alerts page to acknowledge or inspect threshold breaches.`;
    } else {
      body = `No active anomalies across ${online.length} online stations (overall WQI ${scoreText}). Every monitored parameter is currently inside its safe operating band.`;
    }
  } else {
    const targetStation = stations.find((s) => q.includes(s.name.toLowerCase()) || q.includes(s.name.split(" ")[0].toLowerCase()));
    if (targetStation) {
      body = targetStation.offline
        ? `${targetStation.name} is currently OFFLINE. Check probe power and ESP32 telemetry connectivity.`
        : `${targetStation.name} live telemetry: ${targetStation.summary}. Overall fleet WQI is ${scoreText}.`;
    } else {
      const snapshot = online
        .map((s) => `${s.name} (pH ${s.pH ?? "ok"}, Turbidity ${s.turbidity ?? "ok"})`)
        .join(" · ");
      body =
        `Fleet status: Overall WQI is ${scoreText} across ${online.length}/${stations.length} online stations. ` +
        `${snapshot || "All sensors are operating within safe thresholds."} Ask about pH, turbidity, dissolved oxygen, TDS, or anomalies for a targeted breakdown.`;
    }
  }

  return `${body}\n\n${DEMO_QUOTE}`;
}

export async function streamChat(
  messages: ChatMessage[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const systemPrompt = messages.find((m) => m.role === "system")?.content ?? "";
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const fullAnswer = buildHardcodedAnswer(lastUser, systemPrompt);
  const chunks = fullAnswer.match(/\S+\s*/g) ?? [fullAnswer];

  for (const chunk of chunks) {
    if (signal?.aborted) return;
    callbacks.onToken(chunk);
    await new Promise<void>((resolve) => {
      const id = setTimeout(resolve, 18);
      signal?.addEventListener(
        "abort",
        () => {
          clearTimeout(id);
          resolve();
        },
        { once: true },
      );
    });
  }

  if (!signal?.aborted) {
    callbacks.onDone();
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
