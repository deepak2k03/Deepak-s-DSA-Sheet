# Profile Picture Management — Cloudflare R2 & CDN Setup Guide

> **Related Docs:** [Integrations](./integrations.md) · [Build & Deployment](./build-and-deployment.md) · [API Reference](./api-reference.md) · [Database Schema](./database-schema.md)

This runbook explains how to configure a dedicated Cloudflare R2 bucket, least-privilege API credentials, custom CDN delivery, and cleanup workers for the **DSA Sheet** profile picture system.

---

## Processing & Delivery Architecture

```mermaid
flowchart LR
    Crop["Browser: react-easy-crop (1:1)"] -->|"Canvas WebP <= 5 MB"| API["PUT /api/users/me/profile-picture"]
    API -->|"Rate Limit (Mongo TTL)"| Sharp["Sharp Validate + 256x256 WebP (<= 60 KB)"]
    Sharp -->|"PutObject (UUID + immutable)"| R2["Cloudflare R2 Avatars Bucket"]
    R2 -->|"Success"| DB["Atomic MongoDB Swap (User.profilePicture)"]
    DB -->|"Delete Old Key"| Cleanup["Remove Superseded R2 Object / PendingR2Deletion Retry"]
    R2 -.->|"Direct Edge Delivery"| CDN["https://cdn.careerquant.in/..."]
```

### Optimization & Security Specifications

| Property | Enforced Constraint |
| :--- | :--- |
| **Max Original Upload** | `5 MB` (`multer` limit, returns `413` if exceeded) |
| **Allowed Input Types** | `JPEG`, `PNG`, `WebP` verified via binary magic bytes (rejects `GIF`, `SVG`, animated WebP, and pixel bombs) |
| **Output Format & Dimensions** | Static `256 × 256` WebP (`<= 60 KB` adaptive quality, EXIF orientation normalized, metadata stripped) |
| **Object Key Layout** | `profile-pictures/{userId}/{uuid}.webp` (original filenames are never used) |
| **CDN Cache Headers** | `ContentType: image/webp`, `CacheControl: public, max-age=31536000, immutable` |
| **Avatar Display Priority** | `1.` Custom uploaded `profilePicture.url` → `2.` OAuth `avatarUrl` → `3.` Deterministic initials fallback |

---

## 1. Create a Dedicated Cloudflare R2 Bucket

Use a **dedicated public bucket** (e.g., `careerquant-avatars`) separate from visualizer assets so enabling public CDN access never exposes private files.

1. Log in to the **Cloudflare Dashboard** and open **R2 Object Storage**.
2. Click **Create bucket**.
3. Enter `careerquant-avatars` (or your chosen public avatars bucket name).
4. Keep **Automatic** location hint and **Standard** storage class, then click **Create bucket**.

---

## 2. Create Restricted R2 API Credentials

Follow least-privilege access by scoping a dedicated **Account API Token** strictly to `careerquant-avatars`:

1. In **R2 Object Storage**, select **Manage R2 API Tokens** → **Create Account API token**.
2. Set **Permissions** to **Object Read & Write**.
3. Under **Specify bucket(s)**, choose **Apply to specific buckets only** → select `careerquant-avatars`.
4. Copy the generated credentials:
   - **Access Key ID** → `R2_AVATARS_ACCESS_KEY_ID`
   - **Secret Access Key** → `R2_AVATARS_SECRET_ACCESS_KEY`
   - **Account ID** (from R2 overview sidebar) → `R2_ACCOUNT_ID`

> [!NOTE]
> Keeping `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` scoped to `R2_BUCKET_NAME` (visualizers) and `R2_AVATARS_ACCESS_KEY_ID` / `R2_AVATARS_SECRET_ACCESS_KEY` scoped to `R2_AVATARS_BUCKET_NAME` prevents token blasts across buckets. If omitted, `config/r2.js` falls back cleanly to the primary R2 credentials.

---

## 3. Configure a Custom CDN Domain

> [!IMPORTANT]
> Custom Domains on R2 require the parent domain's authoritative DNS zone to live on **Cloudflare DNS** (`*.ns.cloudflare.com`). Furthermore, `.r2.dev` development URLs are intentionally rejected when `NODE_ENV=production`.

1. Open `careerquant-avatars` in Cloudflare R2 → **Settings**.
2. Under **Public access → Custom Domains**, click **Connect Domain**.
3. Enter your CDN subdomain (for example, `cdn.careerquant.in`).
4. Cloudflare automatically creates the proxied DNS route and provisions TLS.
5. Wait until domain status shows **Active**.

> [!TIP]
> If you recently uploaded an image *before* connecting the custom domain, local ISP/browser DNS may negatively cache `NXDOMAIN` for ~15–30 minutes. Flush local DNS (`ipconfig /flushdns` / `chrome://net-internals/#dns`) or enable Secure DNS (`1.1.1.1`) during immediate local verification.

---

## 4. Public Image Access Safety Checklist

- Keep the **S3 API Endpoint** private—only the Express server holds `R2_*` API keys.
- Keep the **`*.r2.dev` Public Development URL disabled** once your custom domain is active.
- Standard `<img src>` tags require no bucket CORS policy; only add `GET`/`HEAD` CORS origins if performing browser-side Canvas reads against stored CDN URLs.

---

## 5. Required Environment Variables

Configure these keys in `server/.env` (see [`server/.env.example`](../server/.env.example)):

```env
# Primary R2 Credentials (visualizers + fallback)
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_BUCKET_NAME=your_visualizer_bucket

# Dedicated Avatars Bucket & Custom CDN Origin
R2_AVATARS_BUCKET_NAME=careerquant-avatars
R2_AVATARS_ACCESS_KEY_ID=your_avatars_token_access_key_id
R2_AVATARS_SECRET_ACCESS_KEY=your_avatars_token_secret_key
R2_PUBLIC_URL=https://cdn.careerquant.in

# Rate Limits (MongoDB RateLimitBucket TTL windows)
PROFILE_PICTURE_HOURLY_LIMIT=5
PROFILE_PICTURE_DAILY_LIMIT=20
PROFILE_PICTURE_IP_HOURLY_LIMIT=20
```

---

## 6. Production Provider Setup (Render & Vercel)

### Render (Backend API)

1. Open your backend service in **Render Dashboard → Environment → Environment Variables**.
2. Set `NODE_ENV=production` along with all `R2_*` and `PROFILE_PICTURE_*` variables above.
3. Save and manually deploy/restart so Express picks up the updated environment.

### Vercel (Frontend SPA)

- **No environment changes are required in Vercel**—`VITE_API_URL` continues routing API uploads to Render, while avatars load directly from `R2_PUBLIC_URL`.
- If configuring a strict `Content-Security-Policy` `img-src` directive in `vercel.json`, whitelist your CDN domain (`https://cdn.careerquant.in`), `https://*.googleusercontent.com`, and `blob:` (used for local crop previews).

---

## 7. Caching, Replacement & Deletion Lifecycle

1. **Instant Cache Busting**: Replacing a photo writes a brand-new UUID key (`profile-pictures/{userId}/{uuid}.webp`), so browsers and Cloudflare edge nodes immediately request the new URL without waiting for `max-age=31536000` expiration.
2. **Replacement (`PUT /api/users/me/profile-picture`)**:
   - Uploads processed WebP to R2 → atomically swaps `User.profilePicture` via `findOneAndUpdate(..., { new: false })`.
   - Rollback guard: if the MongoDB write fails, the newly uploaded R2 object is deleted immediately.
   - Once the DB update succeeds, the previous custom `profilePicture.key` is deleted from R2 (never touching external Google OAuth `avatarUrl` URLs).
3. **Removal (`DELETE /api/users/me/profile-picture`)**: Clears `User.profilePicture` (`null`), removes the custom R2 object, and immediately reverts the UI to OAuth or initials via `AUTH_STATE_EVENT`.
4. **Account Deletion & Retry Worker**: `User` `findOneAndDelete` hooks clean up custom avatars automatically. Any failed R2 `DeleteObjectCommand` is persisted to MongoDB (`PendingR2Deletion`), retried in-memory with exponential backoff, and swept every **10 minutes** by `startR2DeletionRetryWorker()`.

---

## 8. Monitoring, Local Testing & Launch Checklist

### Usage Monitoring (Cloudflare Dashboard → R2 → Metrics)

- **Total Storage**: ~30 KB average per active avatar (~30 MB per 1,000 uploaded avatars).
- **Class A (`PutObject`) & Class B (`GetObject`)**: `Cache-Control: immutable` keeps repeat leaderboard/navbar renders cached at Cloudflare edge rather than hitting Class B R2 reads.

### Local Verification Steps

```bash
npm --prefix server run dev
npm --prefix client run dev
```

1. Sign in, open `/profile`, click the avatar camera badge → **Upload photo**.
2. Crop, zoom, and save → confirm **Header navbar**, **Profile**, and **Leaderboard** update immediately without refreshing the page.
3. Inspect the network request in DevTools (`256×256` `image/webp`, `<= 60 KB`, `Cache-Control: public, max-age=31536000, immutable`).
4. Test **Change photo** (replaces object & deletes old R2 key) and **Remove photo** (restores Google picture or initials fallback).

### Pre-Production Checklist

- [ ] Dedicated public R2 bucket created and isolated from private buckets
- [ ] Scoped `Object Read & Write` Account API token bound only to `R2_AVATARS_BUCKET_NAME`
- [ ] Custom domain (`R2_PUBLIC_URL`) active with TLS and `*.r2.dev` disabled
- [ ] `NODE_ENV=production` and `R2_*` variables configured on Render
- [ ] Client & server test suites and production build passing (`npm --prefix server test`, `npm --prefix client test`, `npm --prefix client run build`)
