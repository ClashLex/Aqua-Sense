# AquaSense 2.0 — TODO

_Analysis date: 2026-10-18 · fixes applied 2026-10-18 · UI/UX rewrite & component diet applied 2026-12-23 · branch `main`_

Legend: `[x]` done · `[ ]` open. Priority: **P0** security/correctness → **P1** reliability/DX → **P2** product gaps.

---

## P0 — Security & correctness

- [x] **Stop shipping the AI API key inside the client bundle.**
      The client no longer reads any API key from the build env (`src/lib/ai-client.ts`). The secret was renamed to `AI_API_KEY` (no `VITE_` prefix) and is read only server-side by the Vite dev middleware (`vite.config.ts`) and the Worker (`src/worker.ts`); both back ends still fall back to the legacy `VITE_AI_API_KEY` name for existing deployments. Also:
      - Rebuilt `dist/` — verified the real key (`sk-or-v1-e895…`) is no longer anywhere in `dist/public` (only the placeholder example text remains).
      - Deleted the leftover `scratch/test_key.js`, which contained the key in plaintext.
      - Updated `.env`, `.env.example`, README, `walkthrough.md`, `api.md`, and the in-app setup snippets to the new scheme.
      - Kept the direct-call path only for user-supplied keys stored in localStorage (static hosting).
- [ ] **Rotate the leaked key.** The old key was embedded in a previously built `dist/public/assets/index-*.js` (local file, gitignored) and may have been deployed publicly. Rotate it at openrouter.ai and update `artifacts/aquasense/.env`. (The key never appeared in git history — verified.)
- [x] **Fix the `deploy` script-name landmine.** Renamed to `deploy:cf` in the root and app `package.json` (documented `pnpm deploy:cf` in `walkthrough.md`).
- [x] **`isAIConfigured()` returning `true` everywhere in production.** Replaced with a one-time `/api/chat` probe (`ensureAIBackendChecked` in `ai-client.ts`): the Worker/dev middleware answer non-POST with 405 (backend present), static hosts answer 404/HTML fallback (→ key-setup dialog shown in Assistant and Copilot). Error handling now parses JSON error bodies and opens the key dialog for 401/403/404/500.
- [x] **Readings API reconciled with docs.** Extracted shared `src/readings.ts` used by both the Worker and the dev middleware: `POST` validates `sensor` (422) and metric ranges (`pH must be between 0 and 14`, etc., 400) and returns `{ status, sensor, received_at }`; `GET` now honors `?sensor=` and `?limit=` (default 100, max 500) and sorts by `received_at` descending. `Guide.tsx` response example updated to match.
- [x] **Analytics time-range buttons now actually work.** `1h/6h/24h/7d` select bucketed series (1m/5m/10m/30m buckets) generated deterministically per sensor/range (`src/utils/syntheticHistory.ts`), anchored to the live reading; x-axis/tooltip labels and the "buckets" header reflect the selected range. Forecast horizon is now up to 2 h (capped at half the span) instead of 1 minute.
- [x] **Water Quality Score unified.** Single `src/utils/score.ts`: weights 25/20/15/25/15, WARNING multiplier 0.4, `scoreSnapshot()` per sensor and `overallScore()` (average across online sensors). Dashboard, Analytics, Assistant, and Copilot all use it — Assistant/Copilot no longer score only the first sensor while calling it "Overall".
- [x] **Alerts auto-resolve.** An active alert resolves after 3 consecutive SAFE readings (with `resolvedAt` recorded), for sensors reporting live; alerts stay active while a sensor is offline. Manual acknowledge unchanged.
- [x] **Analytics "Sensors Online" hardcoded.** Now derived from `currentReadings[*].offline`.
- [x] **Malformed external readings can poison the engine.** Real readings are validated with `Number.isFinite` before touching the physics state; the bookkeeping was reworked (`{ sourceTs, receivedAt, data }`, stale readings compared by `received_at` instead of mutating the payload).

## P1 — Reliability & developer experience

- [x] **Restore `pnpm typecheck`.** Corrupted `node_modules` reinstalled (`pnpm install --frozen-lockfile`); `pnpm typecheck` and `pnpm build` are green again (Worker + shared readings module type-checked too).
- [ ] **Add tests (Vitest — none exist).** Cover: `thresholds.getStatus` boundaries; `anomalyEngine.checkAnomaly` (3-consecutive rule, no re-alert until SAFE, auto-resolve); `linearRegression.predictNext`; `utils/score.ts`; `src/readings.ts` validation/query; physics invariants. A Playwright smoke spec (dashboard renders, "Demo: Trigger Alert" → alert card → acknowledge) would be cheap given the existing `data-testid`s.
- [ ] **Add lint + format scripts.** ESLint (typescript-eslint + react-hooks) alongside the existing Prettier; wire `pnpm lint`, add `.editorconfig`.
- [ ] **Add CI (GitHub Actions).** install → typecheck → lint → test → build; plus a guard that fails the build if `sk-or-` appears in `dist/public`. Optional deploy job invoking `wrangler deploy --secrets-file` from repo secrets.
- [~] **Harden the AI path.** Done: message-shape validation + `max_tokens` cap (2048) in both backends, CORS headers on all Worker `/api/readings` responses and the proxied chat response, JSON error bodies with friendly messages, key-setup CTA in the UI. Remaining: rate limiting; review upstream error passthrough.
- [x] **Readings polling runs forever on dead endpoints.** `fetchRealData` now checks `res.ok` + `content-type: application/json`, validates array payloads, backs off exponentially (3 s → 60 s) on failure, and cancels the timer on unmount.
- [ ] **Worker persistence is per-isolate in-memory** (`latestReadings` Map — acknowledged in a comment). Readings vanish on isolate recycling and only the latest per sensor is kept. If the IoT ingest path is real, persist to KV/D1 and expose history; otherwise state the demo limitation prominently in the UI/docs.
- [ ] **Offline-sensor UX.** `buildSnapshot` forces status `SAFE` while a sensor is offline, its history freezes, but charts/timestamps keep advancing. Consider "last known value + offline" treatment, a freeze marker on the chart, and (product decision) auto-clearing stale active alerts for the offline node — auto-resolve currently intentionally skips offline sensors.

## Deployment hardening (Cloudflare Pages / Workers build failure)

- [x] **Pin the Node version.** `.nvmrc` (`22`) added; `engines.node = ">=20.19.0"` added to the root and app `package.json` (Vite 7 requires 20.19+/22.12+; older Pages build images fail without one of these).
- [x] **Document exact Pages settings + failure triage.** `walkthrough.md` now lists: framework preset `None`, root dir = repo root, build command `pnpm build`, output dir `artifacts/aquasense/dist/public`, plus a table mapping common build-log errors to fixes (`NODE_VERSION=22`, `PNPM_VERSION=11.5.1`, wrong output directory).
- [x] **No `_redirects` SPA hack.** Pages serves `index.html` for unmatched paths natively (the build has no top-level `404.html`), and the Worker uses `assets.not_found_handling: "single-page-application"`. A broad `/* /index.html 200` rule is intentionally *not* shipped: Cloudflare docs state redirects are followed even when an asset matches, so it can shadow hashed JS/CSS.
- [x] **Worker routing hardened.** `run_worker_first: ["/api/*"]` so API requests always reach the Worker; unknown `/api/*` paths now return JSON 404 instead of falling through to the SPA HTML fallback.
- [x] **Deep-link guidance fixed for hosts that need rewrites:** Vercel (`vercel.json` rewrites), Netlify (`netlify.toml` redirect), GitHub Pages (`cp index.html 404.html`), self-host (`npx serve -s`, nginx `try_files` already correct).
- [x] **Linux case-sensitivity audit.** Scripted check of every relative/`@/` import against on-disk case: all 86 source files clean (Windows-only case mismatches would fail the Linux Pages build).
- [ ] **Push the deploy fixes** (`.nvmrc`, `engines`, `wrangler.jsonc`, `src/worker.ts`, docs) and re-run the Pages build.

## P2 — Product gaps vs PRD & polish

- [x] **Prediction horizon mismatch.** Forecast is now bucketed with an up-to-2-hour horizon (see P0), and README/walkthrough wording matches.
- [x] **Alerts page: acknowledge-all and filter by sensor/severity.** `Alerts.tsx` now includes `Active` / `Resolved` / `All` tabs, station and severity filters, and `Acknowledge all`.
- [x] **Analytics: sortable anomaly history columns** (PRD 4.8). `Analytics.tsx` now renders a sortable `Table` (`Time`, `Station`, `Metric`, `Value`, `Severity`, `Status`) plus a station comparison table.
- [x] **MetricCard sparkline** of recent readings (PRD 4.2). `MetricCard.tsx` now renders an inline SVG sparkline of the last 16 readings.
- [ ] **Persist alerts/anomalies across reloads** (localStorage or backend). Today only Assistant chat history persists; anomalies and Copilot history reset on refresh.
- [~] **Accessibility pass.** Done: `aria-label`s on icon-only controls (Copilot FAB/send, anomaly dismiss, theme toggle), `maximum-scale=1` removed from `index.html`, semantic status text shown alongside color. Remaining: full keyboard/`:focus-visible` audit.
- [~] **Dependency/component diet.** Done: deleted 46 unused `src/components/ui/*` files (9 remain), removed unused `QueryClientProvider` from `App.tsx`, and removed `framer-motion` from UI components (CSS dropped 70.6%, JS dropped 26.3%). Remaining: prune unused npm packages from `artifacts/aquasense/package.json` (`@tanstack/react-query`, `framer-motion`, `react-hook-form`, `zod`, `sonner`, `cmdk`, `vaul`, `embla-carousel-react`, `react-day-picker`, `input-otp`, `react-icons`, `date-fns`, `next-themes`, unused `@radix-ui/*`) and consider `knip` in CI.
- [~] **Housekeeping.** Done: `LICENSE` file added (MIT), `scratch/test_key.js` deleted, `deploy:cf` rename. Remaining: drop/justify the unused `@assets` alias (`vite.config.ts`); consolidate `onlyBuiltDependencies` / `allowBuilds` in `pnpm-workspace.yaml` for pnpm 11.

## Documentation drift — all fixed

- [x] Model default: README, `walkthrough.md`, `api.md` now say `google/gemini-2.5-flash:free` (matching every code default).
- [x] "2-hour forecast" claim now matches the implementation.
- [x] `walkthrough.md` GitHub Pages / Docker sections no longer suggest hardcoding keys (static hosts → in-app key dialog; server-side key → Worker via `pnpm deploy:cf`).
- [x] `api.md` env sample now documents `AI_API_KEY` and explains why `VITE_*` must never hold secrets.

---

### Environment note (this checkout)

- Tooling must be run through Windows from this WSL shell: `cmd.exe /c "cd /d C:\Users\ansil\Desktop\Aqua-Sense-main && pnpm …"` (plain `node`/`pnpm` don't resolve in WSL here).
- `artifacts/aquasense/dist/`, `artifacts/aquasense/.env`, and `scratch/` are gitignored. The `.env` now uses the non-`VITE_` `AI_API_KEY` name.
