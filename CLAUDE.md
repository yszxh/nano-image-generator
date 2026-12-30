# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Install dependencies
npm install

# Run production server
npm start

# Run development server with auto-reload
npm run dev
```

Server runs on `http://localhost:3000` by default. No build, lint, or test infrastructure.

## Environment Variables

Create a `.env` file (see `.env.example`):

| Variable | Description | Default |
|---|---|---|
| `GEMINI_API_KEY` | Fallback API key for Gemini image API | (none) |
| `FLOW2API_API_KEY` | Preferred API key for the shared gateway | (none) |
| `FLOW2API_BASE_URL` | Gateway configuration used to derive the video and GPT image REST endpoints | `https://vip.yyds168.net/v1/chat/completions` |
| `METASO_API_KEY` / `MINIMAX_API_KEY` | Server-side MiniMax-H3 API key aliases | (none) |
| `GEMINI_BASE_URL` | Base URL for the Gemini native image API | `https://vip.yyds168.net` |
| `FLOW2API_TIMEOUT_MS` | Request timeout in milliseconds | 300000 (5 min) |
| `FLOW2API_VIDEO_TIMEOUT_MS` | Video job max lifetime in milliseconds | 900000 (15 min) |
| `PROXY_MAX_RETRIES` | Retry count for transient upstream errors | 2 |
| `PROXY_ALLOWED_HOSTS` | Comma-separated CORS proxy whitelist | `vip.yyds168.net,api.yyds168.net,storage.googleapis.com` |
| `PORT` | Server port | 3000 |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins; empty = allow all | (empty) |
| `RATE_LIMIT_PER_MINUTE` | Requests per minute per IP; 0 = disabled | 30 |
| `NODE_ENV` | Environment mode | (none) |

API key resolution: request header `X-Api-Key`, then body param, then `FLOW2API_API_KEY`, then `GEMINI_API_KEY` for images, or legacy video aliases and `GEMINI_API_KEY` for videos.

## Architecture

### Backend (`server.js`)

Single Express server using ES modules (`type: "module"`). All API routes under `/api/`:

**Image generation (synchronous):**
- `POST /api/generate` — text-to-image. Routes Gemini models to `/v1beta/models/{model}:generateContent` and GPT image models to `/v1/images/generations`.
- `POST /api/edit` — image-to-image with optional reference images (up to 5). GPT image models use `/v1/images/edits`; Gemini still uses `generateContent`.

**Video generation (asynchronous MiniMax-H3 job queue):**
- `POST /api/generate-video` — text-to-video. Submits multipart data to `/v1/videos` on the configured gateway and returns `202 Accepted` with `jobId` after the upstream task is created. Advanced parameters and extra media are gateway-dependent multipart extensions.
- `POST /api/generate-video-from-frames` — first-frame or first/last-frame video.
- `POST /api/generate-video-from-references` — multimodal reference video from up to 9 images plus one reference video and one reference audio.
- `GET /api/video-tasks/:id` — poll job status. Returns `{ status, progress, result?, error? }`. Response has `Cache-Control: no-store` to prevent browser caching.
- `GET /api/generated-video/:id` — stream completed video. Looks up job in video task cache.

**Media proxy & config:**
- `GET /api/proxy-image?url=...` — CORS proxy for image URLs with SSRF whitelist (`vip.yyds168.net`, `api.yyds168.net`, `storage.googleapis.com`).
- `GET /api/proxy-video` / `POST /api/proxy-video` — video URL proxy.
- `GET /api/config/status` — reports if server-side API key is configured.
- `GET /api/health` — health check.
- `GET *` — serves `public/index.html` (SPA fallback).

**Key limits & caches:**
- Multer: 50 MB per file, in-memory storage (supports H3 reference video uploads).
- `express.json` body limit: 50 MB (base64 images).
- Image cache: 5 min TTL, max 50 entries, keyed by sanitized URL.
- Video task cache (completed tasks): 1 hour TTL, max 50 entries.
- Video job cache (in-progress jobs): 2 hour TTL, max 100 entries.
- Video polling interval: 2000 ms. Job timeout: 15 min (configurable via `FLOW2API_VIDEO_TIMEOUT_MS`).

**Retry logic:** image requests use configurable transient retries. Video creation is submitted once; if the response supplies a task ID, the worker polls the gateway’s `/v1/videos/{id}` endpoint.

### Frontend (`public/`)

Vanilla JS, no framework or bundler. Classic `<script>` tags load in order at end of `<body>`:

1. **`flow-config.js`** — `window.FlowConfig`: model/ratio config. `buildImageModel(versionId, ratio)` → model string for Gemini or OpenAI API. `getVideoModel(group, modelId, ratio)` → video model string.
2. **`api.js`** — `window.ImageAPI`: fetch wrappers for `/api/*` routes. Image methods (`generate`, `edit`) return immediately with `{ imageBase64?, imageUrl?, ... }`. Video methods (`generateVideo`, pollVideoTask`) return `{ jobId, status, progress, ... }` and status objects respectively. No abort signals on requests.
3. **`history.js`** — `window.HistoryManager`: localStorage `nano_image_history`, capped at 30 entries.
4. **`ui.js`** — `window.UI`: toast notifications, modal dialogs, theme toggle.
5. **`app.js`** — initializes on `DOMContentLoaded`. Manages `state` (global), `TaskManager` (6 max: 2 image, 1 video concurrent), and all event wiring.

**localStorage keys:**
- `nano_api_key`, `nano_ratio`, `nano_model_version`, `nano_theme`
- `nano_gpt_image_quality`, `nano_gpt_image_background`, `nano_gpt_image_output_format` (OpenAI image options)
- `nano_video_ratio`, `nano_text_video_model`, `nano_frame_video_model`, `nano_reference_video_model`, `nano_video_input_mode`
- `nano_video_resolution`, `nano_video_duration`, `nano_video_generate_audio`, `nano_video_context_ir_enabled`
- `nano_tasks` (up to 10 saved task records; workers/promises are runtime-only; persisted `running` status still counts against concurrency on reload)
- `nano_image_history` (up to 30 items)

**Task lifecycle:** Image tasks complete synchronously. Video tasks queue asynchronously; client must poll `/api/video-tasks/{jobId}` until `status: "completed"`. Task deletion removes from list but does not abort in-flight requests or polling loops.

**Model naming & routing:**
- `gemini-3.1-flash-preview` (UI label "Gemini Nano Banana 2") → resolves to `gemini-3.1-flash-image` for API calls.
- `gemini-nano-banana-2.1` → resolves to itself.
- `gpt-image-2`, `gpt-image-2.5`, `gpt-image-2.6` → use GPT image endpoints.
- OpenAI quality/background/output-format options are enabled only for `gpt-image-2`; `gpt-image-2.5` and `gpt-image-2.6` do not support these.
- Image models follow: `{prefix}-{ratio}` (e.g., `gemini-3.1-flash-image-landscape`). Falls back to first supported ratio if unavailable.

## Important Caveats

- **No request cancellation:** Client-side image and video requests have no abort signal. Deleting a task from the UI does not cancel in-flight requests or video polling loops.
- **Video job polling:** Client polls every 2 seconds until completion or timeout. Poll responses have `Cache-Control: no-store` to prevent browser caching stale status.
- **Cross-site history drag-drop:** History items use a custom MIME type (`application/x-history-image`). Image URLs are converted to data URLs when dragged into edit or video input zones.
- **Task persistence on reload:** Saved task records include only URL/metadata, not worker functions or promises. Persisted `running` status still counts against concurrency limits until the job completes or expires (2 hours for video jobs).
- **Media caching:** Proxied images cache in memory for 5 minutes (max 50 entries). Generated video metadata caches for 1 hour; actual video content is streamed on-demand from the upstream API.
