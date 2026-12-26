# Profile Picture Management — Cloudflare R2 & Production Setup Guide

This guide covers configuring Cloudflare R2, restricted API credentials, CDN delivery, cleanup workers, and local testing for the DSA Sheet profile picture management feature.

---

## 1. Create a Dedicated Cloudflare R2 Bucket

Prefer a **dedicated public bucket** for user avatars (e.g., `careerquant-avatars`) separate from visualizer assets or private files so enabling public CDN access never exposes unrelated files.

1. Log in to the **Cloudflare Dashboard** and navigate to **R2 Object Storage**.
2. Click **Create bucket**.
3. Enter a dedicated bucket name (for example, `careerquant-avatars`).
4. Choose **Automatic** location hint (or closest primary region) and **Standard** storage class.
5. Click **Create bucket**.

*(Alternative: if reusing an existing public bucket, ensure only intentionally public objects reside inside it. Avatar objects are always isolated under `profile-pictures/{userId}/{uuid}.webp`.)*

---

## 2. Create Restricted R2 API Credentials

Follow least-privilege access: only allow object read/write inside the avatar bucket.

1. In **R2 Object Storage**, click **Manage R2 API Tokens**.
2. Click **Create API token**.
3. Under **Permissions**, select **Object Read & Write**.
4. Under **Specify bucket(s)**, select **Apply to specific buckets only** and choose your avatar bucket (`careerquant-avatars`) — plus your visualizers bucket if sharing one token on Render.
5. Click **Create API Token** and securely copy:
   - **Access Key ID** -> `R2_ACCESS_KEY_ID`
   - **Secret Access Key** -> `R2_SECRET_ACCESS_KEY`
   - **Account ID** (from R2 dashboard URL/sidebar) -> `R2_ACCOUNT_ID`

---

## 3. Configure a Custom CDN Domain

Do **not** use the temporary `*.r2.dev` development URL in production (the server enforces this guard when `NODE_ENV=production`).

> **Note:** `https://cdn.careerquant.in` below is a **proposed configuration example** — replace or configure your actual DNS zone in Cloudflare.

1. Open your avatar bucket (`careerquant-avatars`) -> **Settings**.
2. Scroll to **Public access** -> **Custom Domains** -> click **Connect Domain**.
3. Enter your subdomain (for example: `cdn.careerquant.in`).
4. Cloudflare automatically provisions an SSL certificate and creates the CNAME/route record if the parent domain (`careerquant.in`) is managed on Cloudflare.
5. Confirm DNS status shows **Active** and TLS is enabled.

---

## 4. Configure Public Image Access Safely

1. Keep the **S3 API Endpoint** private (only accessed by the Express backend using `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`).
2. Keep the **`r2.dev` public URL disabled** in bucket settings so traffic only enters via your custom Cloudflare domain.
3. Because only processed `256 × 256` WebP files are written under `profile-pictures/{userId}/{uuid}.webp` inside this dedicated bucket, public read access exposes nothing outside user avatars.
4. Ensure bucket CORS (if needed for canvas reads; not required for standard `<img src>`) allows `GET` / `HEAD` from your frontend origins only.

---

## 5. Required Environment Variables

Set these variables in `server/.env` (see [server/.env.example](../server/.env.example)):

```env
# Cloudflare R2 Credentials
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_BUCKET_NAME=your_visualizer_or_primary_bucket
R2_AVATARS_BUCKET_NAME=careerquant-avatars
R2_AVATARS_ACCESS_KEY_ID=your_avatars_token_access_key_id
R2_AVATARS_SECRET_ACCESS_KEY=your_avatars_token_secret_key
R2_PUBLIC_URL=https://cdn.careerquant.in

# Optional Rate Limit Overrides
PROFILE_PICTURE_HOURLY_LIMIT=5
PROFILE_PICTURE_DAILY_LIMIT=20
PROFILE_PICTURE_IP_HOURLY_LIMIT=20
```

- `R2_AVATARS_BUCKET_NAME`: Recommended dedicated bucket for avatars. If omitted, falls back cleanly to `R2_BUCKET_NAME`.
- `R2_PUBLIC_URL`: Public HTTPS origin serving avatars directly (no trailing slash). Must **not** end in `.r2.dev` when `NODE_ENV=production`.

---

## 6. Configuring Environment Variables on Render

1. Open your DSA Sheet backend service in the **Render Dashboard**.
2. Go to **Environment** -> **Environment Variables**.
3. Add or verify:
   - `NODE_ENV=production`
   - `R2_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET_NAME`
   - `R2_AVATARS_BUCKET_NAME` (dedicated public avatar bucket)
   - `R2_AVATARS_ACCESS_KEY_ID` & `R2_AVATARS_SECRET_ACCESS_KEY` (dedicated avatars token)
   - `R2_PUBLIC_URL` (e.g., `https://cdn.careerquant.in`)
4. Save and trigger a manual redeploy (Render injects updated env vars on restart).

---

## 7. Vercel Configuration Changes

- **No changes are required in Vercel environment variables** (`VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID` continue to route API requests cleanly to Render).
- Avatars are served directly via `R2_PUBLIC_URL` inside standard `<img>` tags rather than being proxied through Vercel or Express.
- If you enforce a strict `Content-Security-Policy` header (`img-src`) in `vercel.json`, add your CDN domain (e.g. `https://cdn.careerquant.in`) and `https://*.googleusercontent.com` alongside `blob:` (used locally for image cropping preview) to `img-src`.

---

## 8. How Image Caching Works

- Every uploaded avatar receives a newly generated UUID object key:
  `profile-pictures/{userId}/{uuid}.webp`
- Objects are uploaded with:
  ```text
  ContentType: image/webp
  CacheControl: public, max-age=31536000, immutable
  ```
- **Instant cache busting on replace**: Because replacing a photo writes a **new versioned UUID URL** and saves it in MongoDB, browsers and Cloudflare edge caches immediately fetch the new URL without waiting for cache expiration.
- **CDN cache purge note**: Previously deleted versioned URLs are removed from R2 immediately, though any third-party/edge cache still holding the old unreferenced UUID URL until TTL expiry cannot serve it cleanly once evicted (and the old URL is never linked anywhere on the platform). If instant edge eviction of revoked images is required for compliance, trigger a Cloudflare Cache Purge API call for the deleted URL.

---

## 9. How Replaced & Deleted Images Are Cleaned Up

1. **Replacement (`PUT /api/users/me/profile-picture`)**:
   - Validates and optimizes image -> uploads new `{newKey}` -> atomically swaps `User.profilePicture` using `findOneAndUpdate(..., { new: false })`.
   - If the database update fails, `{newKey}` is deleted immediately (no orphans).
   - Once the database update succeeds, `{prevKey}` returned by `findOneAndUpdate` is deleted from R2.
2. **Manual removal (`DELETE /api/users/me/profile-picture`)**:
   - Atomically clears `User.profilePicture` to `null` (preserving `avatarUrl` Google OAuth fallback) and deletes `{prevKey}` from R2.
3. **Permanent user deletion**:
   - `User` pre-delete hook (`findOneAndDelete`) automatically deletes custom `profilePicture.key` objects from R2.
4. **Retry recovery**:
   - If an R2 `DeleteObjectCommand` fails due to transient network/API errors, the job is persisted to MongoDB (`PendingR2Deletion`), retried in-memory with exponential backoff, and swept every 10 minutes by `startR2DeletionRetryWorker()`.

---

## 10. Monitoring R2 Storage & Request Usage

1. In Cloudflare Dashboard -> **R2** -> select `careerquant-avatars` -> **Metrics**.
2. Track:
   - **Total Storage** (target ~30 KB/user -> ~30 MB per 1,000 active avatars).
   - **Class A Operations** (`PutObject` uploads).
   - **Class B Operations** (`GetObject` cache misses). Because `Cache-Control: immutable` caches heavily at Cloudflare CDN edge, repeat leaderboard views hit the CDN edge rather than Class B R2 reads.

---

## 11. Local Testing Checklist

1. Start MongoDB or confirm `MONGO_URI` in `server/.env`.
2. In `server/.env`, configure `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` (or `R2_AVATARS_BUCKET_NAME`), and `R2_PUBLIC_URL` (for local testing with `NODE_ENV=development`, an `https://` public bucket URL or tunnel works cleanly).
3. Start server & client:
   ```bash
   npm --prefix server run dev
   npm --prefix client run dev
   ```
4. Sign in, open `/profile`, click the avatar camera badge -> **Upload photo**:
   - Crop/zoom/reposition -> **Save** -> verify Navbar (`Header`), Profile Hero, `/leaderboard` podium & table, and leaderboard user modal all reflect the new WebP avatar without refreshing the page.
   - Open DevTools -> Network -> inspect the avatar image request (`256×256` WebP, `<= 60 KB`, `Cache-Control: public, max-age=31536000, immutable`).
   - Test **Change photo** (replaces image and deletes previous object in R2) and **Remove photo** (reverts cleanly to Google picture or initials fallback).

---

## 12. Pre-Production Checklist

- [ ] Dedicated public R2 bucket created and private buckets isolated.
- [ ] Scoped R2 API token (`Object Read & Write`) applied only to target bucket(s).
- [ ] Custom CDN domain connected and TLS active (`R2_PUBLIC_URL=https://cdn.careerquant.in` or chosen domain).
- [ ] `*.r2.dev` public URL disabled and `NODE_ENV=production` set on Render.
- [ ] Rate limit env vars verified (`PROFILE_PICTURE_HOURLY_LIMIT=5`, `PROFILE_PICTURE_DAILY_LIMIT=20`).
- [ ] Automated tests and production build passing (`npm --prefix server test`, `npm --prefix client test`, `npm --prefix client run lint`, `npm --prefix client run build`).
