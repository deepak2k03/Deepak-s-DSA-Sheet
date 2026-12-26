# Build & Deployment Guide

This document details the build procedures, environment variable requirements, test execution, and deployment strategies for both the client and server applications.

---

## 1. Development Environment Setup

### 1.1 Prerequisites
- Node.js >= 20.x
- npm >= 10.x
- MongoDB Atlas cluster URI or local MongoDB instance

### 1.2 Installation
Run `npm install` inside both directories:
```bash
# Install client dependencies
npm --prefix client install

# Install server dependencies
npm --prefix server install
```

### 1.3 Running Locally
Start both processes concurrently or in separate terminal sessions:
```bash
# Terminal 1: Start backend server (port 5000)
npm --prefix server run dev

# Terminal 2: Start frontend Vite dev server (port 5173, proxies /api -> http://localhost:5000)
npm --prefix client run dev
```

---

## 2. Environment Variables

### 2.1 Client (`client/.env`)
| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Base URL for backend API requests | `http://localhost:5000/api` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID for SSO | `123456...apps.googleusercontent.com` |

### 2.2 Server (`server/.env`)
| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | HTTP port for Express server | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb+srv://...` |
| `JWT_SECRET` | Secret key for signing session tokens | `your-secure-jwt-secret` |
| `CLIENT_URL` | Allowed CORS origin & client URL | `http://localhost:5173` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated global CORS allowlist (optional) | `https://dsa-sheet.vercel.app,https://careerquant.in` |
| `CAREERQUANT_API_KEY` | Shared secret (`x-api-key`) guarding `/api/auth/stats/:username` | `<32-byte-hex-secret>` |
| `CAREERQUANT_ALLOWED_ORIGINS` | Additional allowed CORS origins for `/api/auth/stats/:username` | `https://careerquant.in,https://www.careerquant.in` |
| `GOOGLE_CLIENT_ID` | Google OAuth verification ID | `123456...apps.googleusercontent.com` |
| `RESEND_API_KEY` | Resend API key for email delivery | `re_123456789...` |
| `EMAIL_FROM` | Sender email address | `DSA Sheet <noreply@domain.com>` |
| `R2_ACCOUNT_ID` | Cloudflare R2 Account ID | `abcdef123456...` |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 Access Key | `abcdef123456...` |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 Secret Key | `secret...` |
| `R2_BUCKET_NAME` | Cloudflare R2 Bucket Name | `dsa-sheet-visualizers` |
| `R2_AVATARS_BUCKET_NAME` | Dedicated R2 bucket for user profile pictures (falls back to `R2_BUCKET_NAME`) | `careerquant-avatars` |
| `R2_AVATARS_ACCESS_KEY_ID` | Dedicated R2 API Access Key ID for avatars bucket (falls back to `R2_ACCESS_KEY_ID`) | `abcdef123456...` |
| `R2_AVATARS_SECRET_ACCESS_KEY` | Dedicated R2 API Secret Key for avatars bucket (falls back to `R2_SECRET_ACCESS_KEY`) | `secret...` |
| `R2_PUBLIC_URL` | Custom CDN domain for public avatars (`r2.dev` blocked in prod) | `https://cdn.careerquant.in` |
| `PROFILE_PICTURE_HOURLY_LIMIT` | Per-user hourly avatar upload/delete cap (default `5`) | `5` |
| `PROFILE_PICTURE_DAILY_LIMIT` | Per-user daily avatar upload/delete cap (default `20`) | `20` |
| `LEETCODE_VERIFICATION_ENABLED` | Enable live LeetCode GraphQL verification (default `false`) | `false` |
| `GFG_VERIFICATION_ENABLED` | Enable live GFG submissions verification (default `false`) | `false` |
| `CODEFORCES_VERIFICATION_ENABLED` | Enable live Codeforces API verification (default `false`) | `false` |
| `SYNC_COOLDOWN_SECONDS` | Per-user cooldown between sync calls (default `60`) | `60` |
| `EXTERNAL_API_TIMEOUT_MS` | HTTP timeout for upstream provider calls (default `8000`) | `8000` |
| `RECENT_SUBMISSION_CACHE_TTL_MS` | Short-lived cache window for single-problem verify (default `120000`) | `120000` |
| `SUBMISSION_MAX_AGE_HOURS` | Maximum submission age window in hours for verifying a problem (default `24`) | `24` |

---

## 3. Testing & Verification

Both packages utilize the native Node.js test runner (`node --test`), eliminating third-party test framework overhead:

```bash
# Run client unit tests
npm --prefix client test

# Run server unit tests
npm --prefix server test

# Verify client TypeScript and production bundle compilation
npm --prefix client run build
```

---

## 4. Production Build & Deployment

### 4.1 Frontend Deployment (Vercel / Netlify / Cloudflare Pages)
- **Root Directory**: `client`
- **Build Command**: `npm run build` (runs `tsc -b && vite build`)
- **Output Directory**: `dist`
- **SPA Routing**: Ensured via `client/vercel.json`:
  ```json
  {
    "rewrites": [
      {
        "source": "/(.*)",
        "destination": "/index.html"
      }
    ]
  }
  ```

### 4.2 Backend Deployment (Render / Railway / VPS / Docker)
- **Root Directory**: `server`
- **Start Command**: `node index.js`
- **Environment**: Ensure all variables in `server/.env` are populated in the hosting provider dashboard.
- **CORS Whitelist**: Ensure `CLIENT_URL` matches the production frontend domain exactly.
- **Process Management**: Use a supervisor such as PM2 or systemd to auto-restart the Node process on unexpected exceptions.

