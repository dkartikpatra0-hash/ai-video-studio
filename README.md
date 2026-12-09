# DK STUDIO

Static GitHub Pages front end for the DK Studio video workflow.

## AI Meeting Room — free-tier backend option

The front end supports:
- Text chat
- Browser speech recognition (where supported)
- Hindi speech synthesis
- Optional hands-free turn-taking
- A configurable secure backend URL

The `worker.js` file uses Cloudflare Workers AI through an `AI` binding. It does **not** require an OpenAI API key. Cloudflare documents a free Workers AI allocation of 10,000 Neurons per day; model usage varies, and requests can stop after the free allocation is used. See https://developers.cloudflare.com/workers-ai/platform/pricing/.

### Set up the backend

1. Create/sign in to a Cloudflare account: https://dash.cloudflare.com/
2. Open **Workers & Pages** and create a Worker (for example, `dk-studio-manager`).
3. Open the Worker editor and replace its starter code with the contents of this repository's `worker.js`.
4. Open the Worker **Settings → Bindings** and add a **Workers AI** binding with variable name exactly `AI`.
5. Deploy the Worker. Copy its URL.
6. In DK STUDIO → AI Meeting Room, paste the Worker URL with `/chat` appended (example: `https://dk-studio-manager.<your-subdomain>.workers.dev/chat`) and click **सर्वर URL सेव करें**.

The browser-only voice features do not themselves provide AI reasoning. Voice input depends on browser support and microphone permission. Cloudflare Workers AI has usage limits; check current pricing/quotas before relying on it.

## Current limitations

GitHub Pages hosts the static front end. Browser storage is local to that browser/device. The backend must be deployed separately by connecting a Cloudflare account. This does not yet provide autonomous video rendering, AI character animation, voice cloning, or MP4 export.
