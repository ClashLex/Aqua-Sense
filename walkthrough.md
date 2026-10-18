# Hosting Walkthrough

This guide covers how to deploy AquaSense to various hosting platforms.

## Prerequisites

- Node.js 20.19+ installed (or 22.12+ — the repo's `.nvmrc` pins Node 22)
- pnpm installed (`npm install -g pnpm`)
- A free API key (see `api.md`)

---

## Option 1: Vercel (Easiest)

### Setup

1. Push your code to a GitHub repository

2. Go to [vercel.com](https://vercel.com) and sign in with GitHub

3. Click **Add New → Project**

4. Import your repository

5. Configure the project:
   - **Framework Preset:** Vite
   - **Root Directory:** `artifacts/aquasense`
   - **Build Command:** `pnpm build`
   - **Output Directory:** `dist/public`

6. No environment variables are required. Vercel hosts the static app only —
   there is no `/api/chat` proxy, so on first use the AI Assistant asks for your
   OpenRouter key and keeps it in your browser only. (If you want the key held
   server-side, use the Cloudflare Worker deployment instead.)

7. Click **Deploy**

Vercel auto-detects Vite and deploys. Your app is live at `your-project.vercel.app`.

### SPA routing on Vercel

Vercel does not fall back to `index.html` for client-side routes, so opening
`your-project.vercel.app/analytics` directly returns a 404. Create
`artifacts/aquasense/vercel.json`:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### Custom Domain

1. Go to your project → **Settings → Domains**
2. Add your domain
3. Update DNS as instructed (A record or CNAME)

---

## Option 2: Netlify

### Setup

1. Push your code to GitHub

2. Go to [netlify.com](https://netlify.com) and sign in

3. Click **Add new site → Import an existing project**

4. Select your repository

5. Configure build settings:
   - **Base directory:** `artifacts/aquasense`
   - **Build command:** `pnpm build`
   - **Publish directory:** `dist/public`

6. No environment variables are required — same as Vercel, static hosting uses
   the in-app key dialog (browser-localStorage) for AI features. Netlify needs
   the redirect below for deep links such as `/analytics` (Cloudflare Pages and
   Cloudflare Workers handle SPA routing natively).

7. Click **Deploy site**

### netlify.toml (recommended)

Create `artifacts/aquasense/netlify.toml`:

```toml
[build]
  command = "pnpm build"
  publish = "dist/public"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

## Option 3: Cloudflare Pages

### Setup

1. Push your code to GitHub

2. Go to [pages.cloudflare.com](https://pages.cloudflare.com)

3. Click **Create a project → Connect to Git**

4. Select your repository

5. Configure (leave **Root directory** empty / repo root):
   - **Framework preset:** None
   - **Build command:** `pnpm build`
   - **Build output directory:** `artifacts/aquasense/dist/public`

   The root `build` script already builds the `artifacts/aquasense` workspace.
   Deep links (`/analytics`, `/alerts`, …) work without extra config: Pages
   serves `index.html` for any path that does not match a file (its native SPA
   behavior — the build has no top-level `404.html`).

6. Click **Save and Deploy**

### If the Pages build fails

Check the build log (Deployments → the failed build). The usual culprits:

| Error in log | Fix |
| --- | --- |
| `Vite requires Node.js version 20.19+ or 22.12+` | Add environment variable `NODE_VERSION = 22` (Settings → Environment variables), or keep the repo's `.nvmrc` (pins Node 22). |
| `Build output directory ... not found` / deployed site is blank | Set the output directory to exactly `artifacts/aquasense/dist/public`. A Vite preset default of `dist` is wrong here. |
| `Cannot find matching keyid` / Corepack error for pnpm | Add `PNPM_VERSION = 11.5.1` (matches the `packageManager` field), or enable Corepack in the build image. |
| `ERR_PNPM_...` lockfile/catalog errors | The build image's pnpm is too old (`catalog:` needs pnpm ≥ 9.5); set `PNPM_VERSION = 11.5.1`. |

**Note:** Deploying through the Pages dashboard is static hosting: the app runs
fine, but `/api/chat` and `/api/readings` do not exist, so AI features use the
in-app key dialog. For the full stack (assets + Worker API), see the next
section.

### Full stack: Worker + assets (AI key stays server-side)

The repo ships a Cloudflare Worker (`src/worker.ts` + `wrangler.jsonc`) that
serves the built assets and proxies `/api/chat` and `/api/readings`.

1. Fill in `artifacts/aquasense/.env` with your key:
   ```
   AI_API_KEY = sk-or-v1-your-key
   VITE_AI_MODEL = google/gemini-2.5-flash:free
   ```
   (`AI_API_KEY` has no `VITE_` prefix on purpose — `VITE_*` variables are
   inlined into the client bundle.)
2. Authenticate wrangler once: `npx wrangler login`
3. Deploy from the repo root:
   ```bash
   pnpm deploy:cf
   ```
   This builds the app and uploads `artifacts/aquasense/.env` as Worker
   secrets (`wrangler deploy --secrets-file`).

The app then works without any user-supplied key: the Worker keeps the secret
and injects it into upstream AI requests.

---

## Option 4: Self-Hosted (VPS / Docker)

### Dockerfile

Create this at the project root:

```dockerfile
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY artifacts/aquasense/package.json ./artifacts/aquasense/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM nginx:alpine
COPY --from=builder /app/artifacts/aquasense/dist/public /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

> Do **not** bake API keys into the image. The nginx container serves static
> files only (no `/api/chat` proxy), so AI features use the in-app key dialog
> and store the key in each visitor's browser.

### nginx.conf

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Build and Run

```bash
docker build -t aquasense .

docker run -p 8080:80 aquasense
```

App is live at `http://localhost:8080`.

### Without Docker

```bash
cd artifacts/aquasense

# Build
pnpm install
pnpm build

# Serve with any static server (-s = SPA fallback)
npx serve -s dist/public
# or
npx vite preview
```

Optional non-secret overrides (only needed if you use a different
OpenAI-compatible provider):

```bash
export VITE_AI_BASE_URL=https://openrouter.ai/api/v1
export VITE_AI_MODEL=google/gemini-2.5-flash:free
```

---

## Option 5: GitHub Pages

### Setup

1. Install the gh-pages package:
   ```bash
   pnpm add -D gh-pages
   ```

2. Add to `artifacts/aquasense/package.json` scripts (use `deploy:gh`, not
   `deploy` — pnpm reserves the `deploy` name for its built-in workspace
   deploy and will not run your script):
   ```json
   "deploy:gh": "gh-pages -d dist/public"
   ```

3. Build and deploy (the `cp` gives GitHub Pages an SPA fallback — it has no
   rewrite support, so it serves `404.html` for unknown paths):
   ```bash
   cd artifacts/aquasense
   pnpm build
   cp dist/public/index.html dist/public/404.html
   pnpm deploy:gh
   ```

4. Go to your repo → **Settings → Pages** → set source to `gh-pages` branch

**Note:** GitHub Pages is static hosting — never hardcode an API key into the
build. Users provide their own key through the in-app dialog, or deploy the
Cloudflare Worker (Option 3) for a server-side key.

---

## Post-Deployment Checklist

1. **Verify the site loads** — Check the homepage renders correctly
2. **Check AI features** — Click Assistant, ask a question, confirm streaming works
3. **Test dark/light mode** — Toggle in the top bar
4. **Check mobile view** — Resize browser to verify responsive layout
5. **Verify sensors work** — Dashboard should show live updating readings
6. **Check alerts** — Click "Demo: Trigger Alert" to verify anomaly detection

---

## Environment Variables Reference

| Variable | Where | Description |
|----------|-------|-------------|
| `AI_API_KEY` | `.env` / Worker secret | Your OpenRouter API key. Read server-side only (Vite dev proxy and Cloudflare Worker) and uploaded via `wrangler deploy --secrets-file`. On static hosting, users set their own key in the in-app dialog instead. |
| `VITE_AI_BASE_URL` | `.env` (optional) | AI API endpoint override. Non-secret; inlined into the bundle at build time. |
| `VITE_AI_MODEL` | `.env` (optional) | Model identifier override. Non-secret; inlined into the bundle at build time. |

**Important:** Never prefix secrets with `VITE_` — every `VITE_*` variable is
inlined into the client bundle at build time and is readable by anyone. The
`AI_API_KEY` name (no prefix) keeps the key out of the browser: in dev the Vite
middleware reads it, in production the Cloudflare Worker reads it.

---

## Cost Estimates

| Platform | Free Tier | Paid |
|----------|-----------|------|
| Vercel | 100 GB bandwidth/mo | $20/mo |
| Netlify | 100 GB bandwidth/mo | $19/mo |
| Cloudflare Pages | Unlimited bandwidth | $0 (free) |
| GitHub Pages | 100 GB bandwidth/mo | Free |
| Self-hosted | N/A | ~$5/mo VPS |

AI API costs are separate and minimal:
- OpenRouter free tier: $0
- Gemini 2.5 Flash (free variant): $0
- Qwen Turbo: ~$0.0003 per chat message
