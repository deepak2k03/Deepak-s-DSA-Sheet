# Build & Deployment Guide

> **Related Docs:** [Architecture](./architecture.md) · [Directory Structure](./directory-structure.md) · [Integrations](./integrations.md) · [R2 Avatar Setup](./profile-picture-r2-setup.md)

This guide covers local development setup, complete environment configuration, database migration scripts, verification commands, and production deployments on Vercel and Render.

---

## 1. Local Development Setup

### Prerequisites

- **Node.js** `>= 20.x` (tested on Node 20 / 22)
- **npm** `>= 10.x`
- **MongoDB Atlas** cluster URI (or local MongoDB instance)

### Installation & Local Startup

```bash
# 1. Install client and server dependencies
npm --prefix client install
npm --prefix server install

# 2. Configure environment files from templates
cp client/.env.example client/.env
cp server/.env.example server/.env
```

Run both services in separate terminals during development:

```bash
# Terminal 1: Start Express API (default port 5000)
npm --prefix server run dev

# Terminal 2: Start Vite dev server (port 5173, proxies /api -> http://localhost:5000)
npm --prefix client run dev
```

> [!NOTE]
> `client/.env.example` intentionally sets `VITE_API_URL=http://localhost:5000` without a trailing `/api`. `apiUrl()` in `client/src/config.ts` normalizes and appends `/api/...` routes automatically.

---

## 2. Environment Variables

### 2.1 Client (`client/.env`)

| Variable | Required | Description | Example |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | Yes | Origin URL of the Express backend | `http://localhost:5000` |
| `VITE_GOOGLE_CLIENT_ID` | For Google SSO | Google OAuth Client ID for `@react-oauth/google` | `123456...apps.googleusercontent.com` |

### 2.2 Server (`server/.env`)

#### Core Server, Authentication & Email

| Variable | Default / Required | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | HTTP port for the Express server |
| `NODE_ENV` | `development` | Enables production guards (hides dev reset/verify tokens, blocks `.r2.dev` avatars) |
| `MONGO_URI` | **Required** | MongoDB Atlas or local connection string (`mongodb+srv://...`) |
| `JWT_SECRET` | **Required** | Secret key for signing 7-day `HS256` session JWTs |
| `ADMIN_EMAILS` | Optional | Comma-separated emails automatically granted `admin` role on signup |
| `GOOGLE_CLIENT_ID` | For Google SSO | Expected OAuth audience validated by `google-auth-library` |
| `ENFORCE_EMAIL_VERIFICATION` | `false` | Rejects unverified Google accounts when `'true'` |
| `RESEND_API_KEY` | Optional | Resend API key for password reset and email verification emails |
| `EMAIL_FROM` | Optional | Verified sender address (`DSA Sheet <noreply@yourdomain.com>`) |
| `CLIENT_URL` | Required in prod | Frontend base URL included in reset emails and allowed CORS origins |
| `CORS_ALLOWED_ORIGINS` | Recommended | Comma-separated additional frontend origins allowed by global CORS (`*` opts into wildcard; in production without it, global CORS falls back to `CLIENT_URL`, `dsa.careerquant.in`, and `careerquant.in`) |

#### Cloudflare R2 Storage & Profile Picture Rate Limits

| Variable | Default | Description |
| :--- | :--- | :--- |
| `R2_ACCOUNT_ID` | `''` | Cloudflare account ID hosting R2 buckets |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | `''` | Primary S3-compatible R2 API token credentials (visualizers & fallback) |
| `R2_BUCKET_NAME` | `''` | Primary bucket storing standalone HTML visualizers |
| `R2_AVATARS_BUCKET_NAME` | Fallback: `R2_BUCKET_NAME` | Dedicated public bucket recommended for user avatars (`careerquant-avatars`) |
| `R2_AVATARS_ACCESS_KEY_ID` / `R2_AVATARS_SECRET_ACCESS_KEY` | Fallback: primary R2 keys | Scoped least-privilege API credentials for `R2_AVATARS_BUCKET_NAME` |
| `R2_PUBLIC_URL` | `''` | Public CDN base URL for avatars (e.g., `https://cdn.careerquant.in`; `.r2.dev` rejected in prod) |
| `PROFILE_PICTURE_HOURLY_LIMIT` | `5` | Max avatar upload/delete requests per user per hour |
| `PROFILE_PICTURE_DAILY_LIMIT` | `20` | Max avatar upload/delete requests per user per day |
| `PROFILE_PICTURE_IP_HOURLY_LIMIT` | `20` | Max avatar upload/delete requests per IP per hour |

#### External Verification & Stats API

| Variable | Default | Description |
| :--- | :--- | :--- |
| `LEETCODE_VERIFICATION_ENABLED` | `false` | Enables live LeetCode GraphQL bio & recent submission checks |
| `GFG_VERIFICATION_ENABLED` | `false` | Enables live GeeksforGeeks submission API checks |
| `CODEFORCES_VERIFICATION_ENABLED` | `false` | Enables live Codeforces REST API bio & submission checks |
| `SUBMISSION_MAX_AGE_HOURS` | `24` | Max age window (hours) for an accepted submission to qualify on verify |
| `SYNC_COOLDOWN_SECONDS` | `60` | Minimum cooldown between external API verification requests per user/platform |
| `EXTERNAL_API_TIMEOUT_MS` | `8000` | Upstream judge HTTP timeout in milliseconds |
| `RECENT_SUBMISSION_CACHE_TTL_MS` | `120000` | Short-lived cache TTL for verification checks (bypassed on live single verify) |
| `CAREERQUANT_API_KEY` | `''` | Shared secret required in `x-api-key` for `GET /api/auth/stats/:username` |
| `CAREERQUANT_ALLOWED_ORIGINS` | `''` | Comma-separated CORS origins allowed for the external stats endpoint |

---

## 3. Verification & Migration Scripts

### Testing & Build Commands

Both workspaces use the built-in Node.js test runner (`node --test`):

```bash
# Run client unit tests (Node native runner with TypeScript type stripping)
npm --prefix client test

# Run server unit & integration tests
npm --prefix server test

# Type-check and compile the production frontend bundle
npx --prefix client tsc -p client/tsconfig.json --noEmit
npm --prefix client run build
```

### One-Off Data Migration Scripts (`server/scripts/`)

| Script | Purpose | Usage |
| :--- | :--- | :--- |
| `migrateUsernames.js` | Backfills collision-free URL-safe `username` / `usernameLower` handles for legacy accounts | `node server/scripts/migrateUsernames.js --dry-run` |
| `migrateUserProgress.js` | Initializes `UserProblemProgress` documents cleanly from existing `User.solvedProblems` | `node server/scripts/migrateUserProgress.js` |
| `populateExternalReferences.js` | Parses `Problem.link` URLs to populate canonical LC/GFG/CF slugs into `externalReferences` | `node server/scripts/populateExternalReferences.js` |

> [!CAUTION]
> Always pass `--dry-run` when supported and verify `MONGO_URI` points to the intended database before running migration scripts against production data.

---

## 4. Production Deployment

| Target | Root Directory | Build / Start Command | Key Platform Notes |
| :--- | :--- | :--- | :--- |
| **Frontend (Vercel)** | `client` | Build: `npm run build` (`vite build`) → Output: `dist` | [`client/vercel.json`](../client/vercel.json) rewrites SPA routes (`/((?!assets/|visualizers/|logo\\.png).*)`) to `/index.html` while keeping static assets direct. |
| **Backend (Render)** | `server` | Start: `node index.js` (`npm start`) | Set `NODE_ENV=production`, populate all required env vars, ensure `CLIENT_URL` & `CORS_ALLOWED_ORIGINS` match exact origins. |

> [!TIP]
> Mount an uptime monitor against `GET /api/health` (`200 OK { "status": "ok" }`) on Render to keep free/starter web dynos warm and verify deployments automatically.
