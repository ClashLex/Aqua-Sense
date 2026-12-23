# AquaSense 2.0

Real-time smart water quality monitoring platform with IoT sensor simulation, anomaly detection, predictive analytics, and an AI assistant.

v1: https://github.com/ClashLex/Aqua-Sense

## Overview

AquaSense monitors 5 water quality parameters across 3 stations (`River Station A`, `Treatment Plant B`, `Distribution Point C`). It runs a correlated physics simulation locally and accepts live IoT readings over `POST /api/readings`. An embedded AI assistant (OpenRouter by default) has live access to current sensor snapshots and water quality scores.

## Features

- **Overview dashboard**: Live readings for 5 metrics across 3 stations, inline SVG sparklines, horizontal water quality score bar, real-time Recharts trend chart with safe-zone bands, station switcher, and crisis simulation (`Trigger crisis`).
- **Predictive analytics**: Linear-regression forecasts (up to 2 hours) across `1h`, `6h`, `24h`, and `7d` ranges, side-by-side station comparison table, and a sortable anomaly history table.
- **Alerts and thresholds**: Debounced alerting after 3 consecutive unsafe readings with auto-resolution after 3 safe readings, status tabs (`Active`, `Resolved`, `All`), station and severity filters, `Acknowledge all`, and a threshold rules table.
- **AI assistant and floating copilot**: Streaming chat with live sensor context injection, server-side key proxying (`/api/chat`), and browser `localStorage` key fallback for static hosting.
- **Setup guide**: 4-tab technical reference (`Overview`, `Hardware`, `REST API`, `AI setup`) with copyable ESP32, cURL, and `.env` snippets.

## Metrics monitored

| Metric | Safe range | Warning | Danger |
| --- | --- | --- | --- |
| pH Level | 6.5 to 8.5 | 6.0 to 6.5 or 8.5 to 9.0 | < 6.0 or > 9.0 |
| Turbidity | < 4 NTU | 4 to 10 NTU | > 10 NTU |
| Temperature | 15 to 25 °C | 25 to 35 °C | > 35 °C |
| Dissolved Oxygen | > 6 mg/L | 4 to 6 mg/L | < 4 mg/L |
| TDS | < 500 ppm | 500 to 1000 ppm | > 1000 ppm |

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 + Vite 7 + TypeScript |
| Styling | Tailwind CSS v4 (light and dark tokens) |
| UI primitives | Radix UI (9 kept primitives in `src/components/ui/`) |
| Charts | Recharts |
| Icons | Lucide React |
| Routing | wouter (path routing + automatic hash fallback for standalone HTML) |
| Edge API | Cloudflare Workers (`src/worker.ts`, `wrangler.jsonc`) |
| AI | OpenRouter (`google/gemini-2.5-flash:free` default) |

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+ (`.nvmrc` pins Node 22)
- pnpm (`npm install -g pnpm`)

### Installation

```bash
git clone https://github.com/ClashLex/Aqua-Sense.git
cd Aqua-Sense
pnpm install

# Optional: configure server-side AI key for local dev
cp artifacts/aquasense/.env.example artifacts/aquasense/.env

pnpm dev
```

The app runs at `http://localhost:5173`.

### AI setup

1. Create a free API key at [openrouter.ai](https://openrouter.ai).
2. Add it to `artifacts/aquasense/.env` (read server-side only by the Vite dev proxy and Cloudflare Worker, never shipped in the client bundle):
   ```env
   AI_API_KEY=sk-or-v1-your-key-here
   VITE_AI_MODEL=google/gemini-2.5-flash:free
   ```
3. Restart `pnpm dev`.

On static hosting without `/api/chat`, open **Assistant** and enter your key in the in-app **API key** dialog (stored only in your browser's `localStorage`). See [api.md](api.md) for details.

### Scripts

```bash
pnpm dev        # Start Vite dev server with local /api/readings and /api/chat middleware
pnpm typecheck  # Type-check frontend and Worker code
pnpm build      # Build production assets into artifacts/aquasense/dist/public
pnpm preview    # Preview the built static bundle
pnpm deploy:cf  # Build and deploy Cloudflare Worker + static assets
```

## Project structure

```text
Aqua-Sense/
├── src/
│   ├── worker.ts               # Cloudflare Worker (/api/readings, /api/chat, static assets)
│   └── readings.ts             # Shared reading validation and query helpers
├── artifacts/
│   └── aquasense/              # Frontend workspace package
│       ├── src/
│       │   ├── components/     # Sidebar, TopBar, MetricCard, RealTimeChart, SensorMap, CopilotChat, ui/
│       │   ├── contexts/       # SensorDataContext (physics engine + API polling), ThemeContext
│       │   ├── hooks/          # useSensorData, use-mobile, use-toast
│       │   ├── lib/            # ai-client.ts (SSE streaming + backend probe), utils.ts
│       │   ├── pages/          # Dashboard, Analytics, Alerts, Assistant, Guide, not-found
│       │   └── utils/          # thresholds, anomalyEngine, score, linearRegression, sensorModels, syntheticHistory
│       ├── .env.example        # AI configuration template
│       ├── vite.config.ts      # Vite 7 config + dev /api middleware
│       └── package.json
├── api.md                      # OpenRouter AI setup guide
├── walkthrough.md              # Hosting and deployment walkthrough
├── TODO.md                     # Engineering status and open items
├── wrangler.jsonc              # Cloudflare Worker configuration
├── package.json                # Root workspace scripts
├── pnpm-workspace.yaml
└── tsconfig.json
```

## Documentation

- [api.md](api.md): Configure OpenRouter AI keys locally and on static hosts.
- [walkthrough.md](walkthrough.md): Deploy to Vercel, Netlify, Cloudflare Pages/Workers, Docker, or GitHub Pages.
- [TODO.md](TODO.md): Tracked engineering tasks, completed fixes, and remaining backlog.

## License

MIT License. See [LICENSE](LICENSE).
