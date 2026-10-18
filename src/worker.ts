import { queryReadings, validateReading } from "./readings";

export interface Env {
  AI_BASE_URL?: string;
  AI_API_KEY?: string;
  AI_MODEL?: string;
  // Legacy secret names, kept for backwards compatibility.
  VITE_AI_BASE_URL?: string;
  VITE_AI_API_KEY?: string;
  VITE_AI_MODEL?: string;
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

export interface ExecutionContext {
  waitUntil(promise: Promise<any>): void;
  passThroughOnException(): void;
}

// Global in-memory state to hold latest sensor readings.
// Note: This is per-isolate in Cloudflare Workers and may be cleared periodically,
// but it is sufficient for the demo/prototype.
const latestReadings = new Map<string, any>();

const READINGS_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // API Readings proxy
    if (url.pathname === "/api/readings") {
      if (request.method === "OPTIONS") {
        return new Response(null, { headers: READINGS_CORS });
      }

      if (request.method === "POST") {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ error: "Invalid JSON body" }, 400, READINGS_CORS);
        }

        const result = validateReading(body);
        if (!result.ok) {
          return json({ error: result.error }, result.status, READINGS_CORS);
        }

        const reading = { ...result.reading, received_at: new Date().toISOString() };
        latestReadings.set(reading.sensor, reading);
        return json(
          { status: "ingested", sensor: reading.sensor, received_at: reading.received_at },
          201,
          READINGS_CORS,
        );
      }

      if (request.method === "GET") {
        const readings = queryReadings(Array.from(latestReadings.values()), {
          sensor: url.searchParams.get("sensor"),
          limit: url.searchParams.get("limit"),
        });
        return json(readings, 200, READINGS_CORS);
      }

      return new Response("Method Not Allowed", { status: 405, headers: READINGS_CORS });
    }

    // Proxy the chat API request so the API key never reaches the browser.
    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405 });
      }

      const apiKey = env.AI_API_KEY || env.VITE_AI_API_KEY;
      if (!apiKey) {
        return json(
          { error: "AI API key not configured on the server. Set the AI_API_KEY secret." },
          500,
        );
      }

      const apiBase = env.AI_BASE_URL || env.VITE_AI_BASE_URL || "https://openrouter.ai/api/v1";
      const model = env.AI_MODEL || env.VITE_AI_MODEL || "google/gemini-2.5-flash:free";

      try {
        const body = (await request.json()) as any;

        if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
          return json({ error: "messages must be a non-empty array" }, 400);
        }

        // Call the OpenAI-compatible AI provider (OpenRouter by default).
        const response = await fetch(`${apiBase}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
            "HTTP-Referer": url.origin,
            "X-Title": "AquaSense",
          },
          body: JSON.stringify({
            model: typeof body.model === "string" && body.model ? body.model : model,
            messages: body.messages,
            stream: body.stream !== false,
            max_tokens: Math.min(Number(body.max_tokens) || 1024, 2048),
            temperature: body.temperature ?? 0.7,
          }),
        });

        // Copy the headers and pipe the streaming body back to the client
        const headers = new Headers(response.headers);
        headers.set("Access-Control-Allow-Origin", "*");

        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      } catch (err: any) {
        return json({ error: err.message }, 500);
      }
    }

    // Any other /api/* path is not a known endpoint. Answer with JSON so that
    // API clients never receive the SPA's index.html (the static-asset layer
    // rewrites unknown paths to index.html).
    if (url.pathname.startsWith("/api/")) {
      return json({ error: "Not found" }, 404, READINGS_CORS);
    }

    // Default fallback to static assets served by Cloudflare Pages/Workers Assets
    return env.ASSETS.fetch(request);
  },
};
