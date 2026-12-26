# Third-Party Integrations

This document covers external integrations used by the DSA Sheet platform: Cloudflare R2 object storage, Resend transactional email, Google Identity OAuth 2.0, and MongoDB Atlas.

---

## 1. Cloudflare R2 Storage (`server/config/r2.js`)

Cloudflare R2 provides zero-egress S3-compatible object storage for standalone interactive algorithm visualizer HTML files and assets.

### 1.1 Configuration Parameters
The following environment variables in `server/.env` configure R2:
- `R2_ACCOUNT_ID`: Cloudflare account identifier.
- `R2_ACCESS_KEY_ID`: S3-compatible API token access key.
- `R2_SECRET_ACCESS_KEY`: S3-compatible API token secret key.
- `R2_BUCKET_NAME`: Primary bucket name (visualizers / fallback).
- `R2_AVATARS_BUCKET_NAME`: Optional dedicated public bucket for user profile pictures (falls back to `R2_BUCKET_NAME`).
- `R2_AVATARS_ACCESS_KEY_ID` & `R2_AVATARS_SECRET_ACCESS_KEY`: Optional least-privilege API token scoped specifically to `R2_AVATARS_BUCKET_NAME` (falls back to `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` if unset).
- `R2_PUBLIC_URL`: Custom CDN origin for direct delivery of public user avatars (e.g., proposed domain `https://cdn.careerquant.in`; `.r2.dev` development URLs are rejected when `NODE_ENV=production`).

### 1.2 Core Operations
- **`uploadToR2({ key, body, contentType, cacheControl, bucket })`**: Streams or pushes file buffer to R2 using `PutObjectCommand` (profile pictures set `CacheControl: 'public, max-age=31536000, immutable'`).
- **`getFromR2(key)`**: Retrieves object body and headers using `GetObjectCommand`.
- **`deleteFromR2({ key, bucket })`**: Deletes asset using `DeleteObjectCommand` (backed by `PendingR2Deletion` retry worker for profile picture cleanup).
- **`checkR2Connection()`**: Tests credential validity and bucket accessibility via `HeadBucketCommand`.

If R2 credentials are not set, the platform safely logs a warning and falls back to local storage or marks uploads as unavailable without crashing.

---

## 2. Resend Email Delivery (`server/utils/email.js`)

Resend provides reliable transactional email delivery for password recovery and account verification.

### 2.1 Configuration Parameters
- `RESEND_API_KEY`: API key obtained from [resend.com](https://resend.com).
- `EMAIL_FROM`: Sender address format (e.g., `DSA Sheet <noreply@yourdomain.com>`).
- `CLIENT_URL`: Base URL of the React client (e.g., `http://localhost:5173` or production domain) used to formulate reset links.

### 2.2 Error Handling & Resilience
- If `RESEND_API_KEY` is omitted in development, `sendEmail` prints a warning to the console and safely returns `{ success: false }` instead of throwing an unhandled rejection.
- All email attempts in `routes/auth.js` are wrapped in try/catch blocks to ensure API requests still conclude gracefully even if downstream delivery fails.

---

## 3. Google OAuth 2.0 (`@react-oauth/google` & `google-auth-library`)

Provides passwordless authentication using Google accounts.

### 3.1 Client-Side Setup
- Wrapped at the application root in `client/src/main.tsx` or `App.tsx` using Google OAuth provider.
- Environment Variable: `VITE_GOOGLE_CLIENT_ID` in `client/.env`.

### 3.2 Server-Side Verification
- Environment Variable: `GOOGLE_CLIENT_ID` in `server/.env`.
- Handled in `server/routes/auth.js`:
  ```javascript
  const { OAuth2Client } = require('google-auth-library');
  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  ```
- Extracts `sub` (Google user ID), `email`, and `name`, linking or creating a User record with `authProvider: 'google'`.

---

## 4. MongoDB Atlas (`server/config/db.js` or `index.js`)

Database clustering and persistent document storage.

### 4.1 Configuration
- `MONGODB_URI`: Standard or SRV connection string with credentials and database name (e.g., `mongodb+srv://user:pass@cluster.mongodb.net/dsasheet?retryWrites=true&w=majority`).
- Connection flags ensure automatic index builds, reconnection retry logic, and pool size optimizations.

---

## 5. External Submission Verification (LeetCode, GeeksforGeeks & Codeforces)

External coding submission verification is handled via modular backend adapters in `server/services/verification/` behind explicit feature flags.

### 5.1 Authorization, Limitations & Feature Flags
- **`LEETCODE_VERIFICATION_ENABLED`** (default `false`): Uses `POST https://leetcode.com/graphql` (`matchedUser` `aboutMe` bio check + `recentAcSubmissionList`) with `Referer: https://leetcode.com` and `Origin: https://leetcode.com` headers. Unofficial API protected by Cloudflare/rate-limits and restricted under LeetCode ToS without explicit permission; verification fetches live on demand per problem (never serving stale pre-solve cache) and requires a qualifying accepted submission within the last 24 hours (`SUBMISSION_MAX_AGE_HOURS=24`, with a 15-minute forward clock-skew allowance).
- **`GFG_VERIFICATION_ENABLED`** (default `false`): Targets `https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/` and `https://www.geeksforgeeks.org/user/<handle>/`. Queries the current and previous IST calendar months (plus summary fallback) to retrieve per-submission timestamps, parses naive GFG timestamps as IST (`+05:30`), and retains the newest valid timestamp per normalized slug. Legacy endpoints and automated scraping are restricted under GeeksforGeeks ToS and often require session auth; when disabled or blocked, account ownership falls back cleanly to admin `MANUAL_REVIEW`. Once verified for a problem within the 24-hour window, the evidence persists permanently on the platform.
- **`CODEFORCES_VERIFICATION_ENABLED`** (default `false`): Uses the official public Codeforces REST API (`https://codeforces.com/api/user.info` checking `firstName`, `lastName`, and `organization` for the `CQ-VERIFY` token, and `https://codeforces.com/api/user.status?handle=<handle>&from=1&count=100` checking `verdict === 'OK'` with `creationTimeSeconds` within the last 24 hours). Normalizes `/problemset/problem/<contestId>/<index>`, `/contest/<contestId>/problem/<index>`, and `/gym/<contestId>/problem/<index>` URLs to canonical `<contestId>-<indexLower>` slugs (e.g., `4-a`).
- Never stores external passwords or session cookies, never bypasses CAPTCHAs/anti-bot gates, hardcodes upstream URLs in `server/utils/verificationConfig.js` to prevent SSRF, and emits structured `[verification]` server diagnostic logs (without secrets) when slug matching or the 24-hour/reset filter rejects a submission.

