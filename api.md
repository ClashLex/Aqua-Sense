# AI Setup Guide

This guide will show you how to enable the AI Chatbot and Assistant features in AquaSense using **OpenRouter**, which is 100% free and very easy to set up.

---

## Quick Start (Under 2 minutes)

### Step 1: Get a Free API Key
We use OpenRouter to access powerful AI models for free. You don't need a credit card.

1. Go to [openrouter.ai](https://openrouter.ai)
2. Click **Sign In** and create a free account.
3. Once logged in, go to **Keys** in your dashboard.
4. Click **Create Key**, name it something like "AquaSense", and copy the key (it will look like `sk-or-v1-...`).

### Step 2: Add the Key to Your Project
Now we need to tell AquaSense to use this key.

1. Open your project folder.
2. Inside the `artifacts/aquasense/` directory, find the file named `.env.example`.
3. Rename or copy this file so it is exactly named `.env`.
4. Open the `.env` file and replace the placeholder text with your actual key:

```text
AI_API_KEY=sk-or-v1-your-actual-key-goes-here
VITE_AI_MODEL=google/gemini-2.5-flash:free
```

*Note: Make sure there are no extra spaces around the equal signs!*

**Why `AI_API_KEY` and not `VITE_AI_API_KEY`?** Vite inlines every `VITE_*`
variable into the client bundle at build time — a `VITE_`-prefixed key would be
readable by anyone who opens the deployed site. `AI_API_KEY` is read only on the
server (the Vite dev middleware, and the Cloudflare Worker in production) and is
never shipped to the browser.

### Step 3: Restart and Enjoy!
If your development server is running, stop it and start it again so it picks up the new key:

```bash
pnpm dev
```

That's it! The AI features are now active. You can click **Assistant** in the sidebar to start chatting, and it will have live access to your sensor data.

**Static hosting (Vercel, Netlify, GitHub Pages) has no server component**, so
`/api/chat` does not exist there. The Assistant detects this and shows an
in-app key dialog — paste your key there once and it is stored in your browser's
localStorage only. To keep the key server-side in production, deploy the
Cloudflare Worker (`pnpm deploy:cf`, see `walkthrough.md`).

---

## Troubleshooting

**"AI not configured" message**
- Make sure your file is named exactly `.env` (with the dot at the beginning).
- Ensure the file is located inside `artifacts/aquasense/` (not in the main root folder).
- Remember to restart your server (`pnpm dev`) after making changes.

**"API error 401: Unauthorized"**
- Double-check that you copied the entire key from OpenRouter and didn't accidentally include any spaces.

**Empty responses**
- Sometimes the free models can be busy. Wait a minute and try asking your question again.
