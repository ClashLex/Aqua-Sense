# AquaSense

Real-time smart water quality monitoring demo platform with IoT sensor simulation, anomaly detection, predictive analytics, and an interactive telemetry assistant.

Live demo: https://aquasense.clashlex.workers.dev/

## Overview

AquaSense monitors 5 water quality parameters across 3 stations (`River Station A`, `Treatment Plant B`, `Distribution Point C`). It runs a correlated physics simulation locally and accepts live IoT readings over `POST /api/readings`.

## Features

- **Overview dashboard**: Live readings for 5 metrics across 3 stations, inline SVG sparklines, interactive metric cards linked to a real-time Recharts stream, Liquid Glass station switcher, and crisis simulation (`Trigger crisis`).
- **Predictive analytics**: Linear-regression forecasts across `1h`, `6h`, `24h`, and `7d` ranges, custom station dropdown, side-by-side station comparison table, and a sortable anomaly history table.
- **Alerts and thresholds**: Debounced alerting after 3 consecutive unsafe readings with auto-resolution after 3 safe readings, swiping status tabs (`Active`, `Resolved`, `All`), custom station and severity dropdown filters, `Acknowledge all`, and a threshold rules table.
- **Demo assistant and floating copilot**: Streaming hardcoded responses driven by live simulated station telemetry, with a clear demo-mode quote on every reply.
- **Setup guide**: 4-tab technical reference (`Overview`, `Hardware`, `REST API`, `AI setup`) with copyable ESP32 and cURL snippets.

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
| Styling & Typography | Tailwind CSS v4 (coastal paper light / true-black dark) + Paper Inko & Patrick Hand |
| Liquid Glass UI | `liquidui` (`GlassScene`, `GlassSurface`, `GlassButton`, `GlassTabBar`, `GlassSegmented`) |
| Audio feedback | `tonette` (procedural Web Audio UI cues) |
| Brand & Icons | `@winkfold/avatars` (`BauhausAvatar` brand icon & favicon) + bespoke SVG icons |
| Charts | Recharts |
| Routing | `wouter` (path routing + hash fallback) |
| Edge API | Cloudflare Workers (`src/worker.ts`, `wrangler.jsonc`) |

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+ (`.nvmrc` pins Node 22)
- pnpm (`npm install -g pnpm`)

### Installation & scripts

```bash
git clone https://github.com/ClashLex/Aqua-Sense.git
cd Aqua-Sense
pnpm install
pnpm dev
```

Available scripts:

```bash
pnpm dev        # Start Vite dev server at http://localhost:5173
pnpm typecheck  # Type-check frontend code
pnpm build      # Build production assets into artifacts/aquasense/dist/public
pnpm preview    # Preview the built static bundle
pnpm deploy:cf  # Build and deploy Cloudflare Worker + static assets
```

## License

MIT License. See [LICENSE](LICENSE).
