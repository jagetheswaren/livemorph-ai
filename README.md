# LiveMorph Try-On & Studio

**Real-time virtual garment try-on widget & live generative video platform powered by WebRTC and the Decart JavaScript SDK (`@decartai/sdk`).**

---

## Overview

LiveMorph lets shoppers and creators open their camera, try on dresses, tops, jackets, or eyewear live in the browser, compare before/after feeds, record clips, and embed the try-on experience into any storefront with a single `<script>` tag.

- **Primary Experience (`/` & `/tryon`):** Clean, light, neutral virtual try-on screen with a garment row, one live camera stage, seamless garment switching via `setImage(blob, { prompt, enhance })` without reconnecting, **Compare**, **Snapshot**, **Record / Last 10s**, **Auto-connect** person presence detection, and **Cost Guard** metering.
- **Embeddable Storefront Widget (`/widget.js` & `/embed`):** Tiny async JavaScript snippet (`< 4 KB`) that adds a `"Try on"` button to product cards, inherits host fonts without touching host CSS, opens an isolated try-on `<iframe>`, and passes garment URLs via origin-validated `postMessage`.
- **Garment Library & Quality Checker (`/garments`):** Upload custom clothing images (`PNG`, `JPG`, `WEBP`, up to `5 MB`) with automated checks for minimum `512×512` resolution and clean light backgrounds.
- **Advanced Studio (`/studio`, `/explore`, `/projects`, `/mirror`, `/remote`):** Layered 3-slot **Morph Stack**, **LiveMorph Director** (text + voice + 5-second preview), **Prompt Copilot**, **Scene Remixes**, **Two-Device Mirror Pairing**, and async **Decart Video Job Queue**.
- **Multi-Provider Try-On Architecture (Zero Lock-In):**
  1. **Decart Live AI (`lucy-vton-latest` / `lucy-2.6`):** Real-time WebRTC generative clothing drape & world restyle (requires `DECART_API_KEY`).
  2. **AR Body/Face Fit (`mediapipe-fit` — 100% Free, Zero API Key):** Real-time 30 FPS browser pose & face landmark tracking via `@mediapipe/tasks-vision` (`PoseLandmarker` + `FaceLandmarker`) that aligns white-background dresses, jackets, tops, eyewear, and headwear to your shoulders, torso, and face live.
  3. **AI Photo Fit (`POST /api/tryon/snapshot`):** Photorealistic single-frame virtual try-on using `FAL_KEY` (`fal-ai/fashn/tryon/v1.6`), `REPLICATE_API_TOKEN` (`cuuupid/idm-vton`), or `HF_TOKEN` / public `yisol/IDM-VTON` Hugging Face Space.
  4. **Local Shader Preview (`local-shader`):** Zero-cost WebGL color/filter preview explicitly labeled **`Preview only, no clothing`**.

---

## Architecture

```
Browser (React + Vite + TypeScript)
  ├── Primary Try-On UI (/, /tryon, /widget.js)
  │     ├── Camera / Person Detector (getUserMedia)
  │     ├── DecartProvider ──▶ POST /api/session ──▶ Short-lived token
  │     │                         └── WebRTC directly to Decart (lucy-vton-latest / lucy-2.6)
  │     ├── LocalShaderProvider ──▶ WebGL preview ("Preview only, no clothing")
  │     └── MediaRecorder ──▶ WebM Record + 10s rolling buffer + PNG Snapshot
  │
Express Backend (TypeScript, Helmet, CORS, Zod, JWT httpOnly cookies, Rate Limits)
  ├── /api/auth       (register, login, logout, me)
  ├── /api/session    (authenticated short-lived Decart token broker + daily budget)
  ├── /api/garments   (custom garment upload & per-user listing)
  ├── /api/jobs       (async Decart video queue submit, poll, result)
  ├── /api/director   (3-layer MorphStack composer & Prompt Copilot)
  ├── /api/projects   (saved studio configurations)
  ├── /api/remixes    (saved & forked look stacks)
  └── /api/mirror     (6-digit TTL pairing codes + SSE remote sync)
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+ (`node -v`)
- Optional: a Decart API key from [platform.decart.ai](https://platform.decart.ai) for live generative try-on and restyling
- Optional: MongoDB (`MONGO_URI`) and OpenAI key (`OPENAI_API_KEY`)

### 2. Configure Backend Environment
Copy `server/.env.example` to `server/.env`:

```env
PORT=5001
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/livemorph
JWT_SECRET=replace-with-strong-secret
DECART_API_KEY=your_private_decart_api_key
FAL_KEY=
REPLICATE_API_TOKEN=
HF_TOKEN=
OPENAI_API_KEY=
MAX_SESSION_SECONDS=120
DAILY_BUDGET_SECONDS=600
```

> **Security rule:** Never expose `DECART_API_KEY` or `OPENAI_API_KEY` in `client/` or any `VITE_*` variable. The browser only ever receives short-lived client tokens from `POST /api/session`.

### 3. Install & Run
```bash
npm install
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **Backend:** `http://localhost:5001` (`GET /api/health`)

---

## Embedding on Any Storefront

Add `data-livemorph-garment` and load `/widget.js` asynchronously:

```html
<div
  data-livemorph-garment="https://your-store.com/images/silk-dress.png"
  data-livemorph-desc="Coral Silk Slip Dress"
></div>
<script async src="https://your-livemorph-domain.vercel.app/widget.js"></script>
```

Set `VITE_ALLOWED_EMBED_ORIGINS` in the client environment (comma-separated) to restrict which storefront origins can pass garment messages to the isolated iframe.

---

## Deployment

- **Client (Vercel):** Root `client/`, build command `npm run build --workspace=shared && npm run build --workspace=client`, output `client/dist`, SPA rewrites configured in `client/vercel.json`, set `VITE_API_BASE_URL` to your Render backend URL.
- **Server (Render):** Blueprint provided in `render.yaml`. Set `DECART_API_KEY`, `JWT_SECRET`, `CLIENT_ORIGIN`, and `MONGO_URI` in Render environment variables.

---

## Verification Status

See [docs/status.md](docs/status.md) for the verified/unverified component matrix and real test evidence.
