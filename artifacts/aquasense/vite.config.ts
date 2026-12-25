import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { queryReadings, validateReading } from "../../src/readings";

const READINGS_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "api-proxy",
        configureServer(server) {
          const localReadings = new Map<string, any>();

          server.middlewares.use(async (req, res, next) => {
            const url = new URL(req.url || "/", "http://localhost");

            const sendJson = (status: number, data: unknown, extraHeaders: Record<string, string> = {}) => {
              res.writeHead(status, { ...extraHeaders, "Content-Type": "application/json" });
              res.end(JSON.stringify(data));
            };

            const readBody = (): Promise<unknown> =>
              new Promise((resolve, reject) => {
                let bodyStr = "";
                req.on("data", (chunk) => { bodyStr += chunk; });
                req.on("end", () => {
                  try {
                    resolve(JSON.parse(bodyStr));
                  } catch {
                    reject(new Error("Invalid JSON body"));
                  }
                });
                req.on("error", reject);
              });

            if (url.pathname === "/api/readings") {
              if (req.method === "OPTIONS") {
                res.writeHead(204, READINGS_CORS);
                res.end();
                return;
              }

              if (req.method === "POST") {
                try {
                  const body = await readBody();
                  const result = validateReading(body);
                  if (!result.ok) {
                    sendJson(result.status, { error: result.error }, READINGS_CORS);
                    return;
                  }
                  const reading = { ...result.reading, received_at: new Date().toISOString() };
                  localReadings.set(reading.sensor, reading);
                  sendJson(
                    201,
                    { status: "ingested", sensor: reading.sensor, received_at: reading.received_at },
                    READINGS_CORS,
                  );
                } catch (e: any) {
                  sendJson(400, { error: e.message }, READINGS_CORS);
                }
                return;
              }

              if (req.method === "GET") {
                const readings = queryReadings(Array.from(localReadings.values()), {
                  sensor: url.searchParams.get("sensor"),
                  limit: url.searchParams.get("limit"),
                });
                sendJson(200, readings, READINGS_CORS);
                return;
              }

              res.writeHead(405, READINGS_CORS);
              res.end("Method Not Allowed");
              return;
            }

            if (url.pathname === "/api/chat") {
              if (req.method !== "POST") {
                res.statusCode = 405;
                res.end("Method Not Allowed");
                return;
              }

              // The key is read at dev-server runtime only; it is never exposed
              // to the client bundle.
              const apiKey = env.AI_API_KEY || env.VITE_AI_API_KEY;
              if (!apiKey) {
                sendJson(500, { error: "AI API key not configured. Add AI_API_KEY to artifacts/aquasense/.env." });
                return;
              }

              try {
                const body = (await readBody()) as any;

                if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
                  sendJson(400, { error: "messages must be a non-empty array" });
                  return;
                }

                const apiBase = env.AI_BASE_URL || env.VITE_AI_BASE_URL || "https://openrouter.ai/api/v1";
                const model = env.AI_MODEL || env.VITE_AI_MODEL || "google/gemini-2.5-flash:free";

                const response = await fetch(`${apiBase}/chat/completions`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`,
                  },
                  body: JSON.stringify({
                    model: typeof body.model === "string" && body.model ? body.model : model,
                    messages: body.messages,
                    stream: body.stream !== false,
                    max_tokens: Math.min(Number(body.max_tokens) || 1024, 2048),
                    temperature: body.temperature ?? 0.7,
                  }),
                });

                res.statusCode = response.status;
                response.headers.forEach((val, key) => {
                  res.setHeader(key, val);
                });

                if (response.body) {
                  const reader = response.body.getReader();
                  while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    res.write(value);
                  }
                }
                res.end();
              } catch (err: any) {
                sendJson(500, { error: err.message });
              }
              return;
            }

            next();
          });
        },
      },
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "src"),
        "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
      },
      dedupe: ["react", "react-dom"],
    },
    root: path.resolve(import.meta.dirname),
    build: {
      outDir: path.resolve(import.meta.dirname, "dist/public"),
      emptyOutDir: true,
      target: "es2022",
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (id.includes("recharts") || id.includes("d3-") || id.includes("victory-vendor")) {
              return "vendor-charts";
            }
            if (id.includes("liquidui")) {
              return "vendor-liquidui";
            }
            if (id.includes("@radix-ui")) {
              return "vendor-radix";
            }
            if (id.includes("@winkfold/avatars")) {
              return "vendor-avatars";
            }
            if (id.includes("react-dom") || id.includes("/react/") || id.includes("wouter")) {
              return "vendor-react";
            }
          },
        },
      },
    },
    server: {
      port: Number(process.env.PORT) || 5173,
      host: "0.0.0.0",
      allowedHosts: true,
      fs: {
        strict: true,
      },
    },
    preview: {
      port: Number(process.env.PORT) || 4173,
      host: "0.0.0.0",
      allowedHosts: true,
    },
  };
});
