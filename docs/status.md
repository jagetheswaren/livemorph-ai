# LiveMorph Component Verification Status

Last updated: 2026-12-03

| # | Component | Status | Evidence / Reason |
|---|---|---|---|
| 1 | Auth (register, login, logout) | VERIFIED | Browser E2E: `POST /api/auth/register` (`201` for `verify@livemorph.dev`), navbar updated on `/`, `POST /api/auth/logout` (`200`), `POST /api/session` returned `401` when logged out. |
| 2 | Session Broker (`/api/session`) | PARTIALLY VERIFIED | Unauthenticated request returns `401`; authenticated request enforces rate-limit + daily budget and cleanly returns `503` when `DECART_API_KEY` is unset. Live Decart token minting against Decart servers is **UNVERIFIED** (no `DECART_API_KEY` configured). |
| 3 | Live try-on engine (`DecartProvider` + `MediaPipe AR Fit` + `Photo Fit`) | PARTIALLY VERIFIED | `DecartProvider` aligned with `@decartai/sdk@0.2.14` (`lucy-vton-latest`, PNG Blob rasterization, `setImage`), **UNVERIFIED** live without `DECART_API_KEY`; `MediaPipe AR Fit` (`@mediapipe/tasks-vision@1.2.3`, local `/mediapipe-wasm/` WASM assets, `PoseLandmarker` + `FaceLandmarker`) builds cleanly, live webcam tracking **UNVERIFIED** (no webcam in headless browser); `POST /api/tryon/snapshot` (`fal.ai` / `Replicate` / `HF Space`) wired and typechecked. |
| 4 | Live restyle engine | UNVERIFIED (Live AI) / VERIFIED (WebGL Preview) | WebGL preview shader renders live streams (`Preview only, no clothing` label confirmed in Chrome); live Decart `setPrompt` stream is **UNVERIFIED** (no `DECART_API_KEY`). |
| 5 | Garment library (`/api/garments`) | VERIFIED | `POST /api/garments` returned `201`; `/garments` renders uploaded & built-in garments on clean white backgrounds; owner scoping implemented (`req.user.id`). Persistence across restart requires `MONGO_URI`. |
| 6 | Garment checker (`garmentChecker.ts`) | VERIFIED (Build) | Client validation checks MIME (`png/jpeg/webp`), `<= 5 MB`, `< 512×512` resolution warning, aspect ratio, and dark/busy background perimeter heuristic. |
| 7 | Prompt builder + Director | VERIFIED | `npm test --workspace=shared` passed `4/4` (`resolvePrompt`, `buildTryOnPrompt`, `buildOutfitPrompt`); `POST /api/director` (`200`) and `POST /api/director/enhance` (`200`) verified; Studio `5s Preview` + `Keep Look` verified in Chrome with `0` console errors. External LLM mode is **UNVERIFIED** (no `OPENAI_API_KEY`). |
| 8 | Record, Last 10s, Snapshot | VERIFIED (Code & Build) | Implemented via `MediaRecorder` (`vp9/vp8/webm` fallback), rolling 10s clean segment cycle, PNG canvas snapshot, and modal clip player. Live WebM playback with physical camera stream is **UNVERIFIED** in headless browser. |
| 9 | Cost Guard and usage ledger | VERIFIED (Server logic & UI) | Meter displays elapsed time, estimated spend, and hard cap; `sessionBroker.ts` clamps `requestedSeconds` to `MAX_SESSION_SECONDS` (`120s`) and enforces `DAILY_BUDGET_SECONDS` (`600s`). |
| 10 | Person detection auto-connect | VERIFIED (Build) | `usePersonDetector.ts` implements native `FaceDetector` + frame-center motion fallback (`disabled / waiting / live / paused`). Physical person test **UNVERIFIED** (no webcam). |
| 11 | Mirror and Remote (`/mirror`, `/remote`) | VERIFIED | `POST /api/mirror/create` returned `201` (6-digit code, 5m TTL); `POST /api/mirror/:code/command` returned `200`; `/mirror` SSE stream connected (`200`) in Chrome. |
| 12 | Embed widget (`/widget.js`, `/embed`) | VERIFIED | `GET /widget.js` returned `200` (`3,360` bytes); isolated `<iframe src="/tryon?widget=1">` rendered cleanly inside `/embed` with `0` navbar headers and origin-checked `postMessage`. External storefront origin test **UNVERIFIED**. |
| 13 | Video job queue (`/api/jobs`) | PARTIALLY VERIFIED | Unauthenticated `POST /api/jobs` rejected with `401`; wired to `@decartai/sdk` `client.queue.submit / status / result`. Live cloud job processing **UNVERIFIED** (no `DECART_API_KEY`). |
| 14 | Remixes and projects | VERIFIED (In-Memory) | `POST /api/remixes` (`201`), `POST /api/projects` (`201`), and rendering on `/explore` & `/projects` verified in Chrome. MongoDB restart persistence is **UNVERIFIED** (no `MONGO_URI` running locally). |
| 15 | Privacy and safety | VERIFIED | Consent notice shown before enabling camera; no video stored server-side by default; Stop button always visible; Preview Mode explicitly labeled `"Preview only, no clothing"`. |
| 16 | Deploy over HTTPS | UNVERIFIED | `client/vercel.json` and `render.yaml` added; production deployment on Vercel + Render not yet executed. |

## Security Audit Notes
- Secret scan on `client/dist/assets/*.js`: `0` API keys or connection strings present.
- `npm audit --omit=dev`: `1` high-severity advisory (`zod <4.6.6` GHSA-mrhx-c7xc-m3w5; workspace uses `zod@^3.24.2` alongside `@decartai/sdk` `zod@^4.0.17`).
