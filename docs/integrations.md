# Third-Party Integrations

> **Related Docs:** [Architecture](./architecture.md) · [API Reference](./api-reference.md) · [Database Schema](./database-schema.md) · [Build & Deployment](./build-and-deployment.md) · [R2 Avatar Setup](./profile-picture-r2-setup.md)

This guide documents all external services integrated into **DSA Sheet**, their configuration variables, resilience fallbacks, and security boundaries.

---

## Integration Summary

| Service | Primary Purpose | Configuration Source | Fallback / Guard Behavior |
| :--- | :--- | :--- | :--- |
| **Cloudflare R2** | Visualizer HTML storage & WebP avatars | `server/config/r2.js` | Logs warning and disables/falls back to local visualizers if credentials are missing |
| **MongoDB Atlas** | Primary document database & TTL limits | `server/config/db.js` (`MONGO_URI`) | Fails fast on startup if unreachable |
| **Google Identity OAuth 2.0** | One-click SSO & initial `avatarUrl` | `routes/auth.js`, `client/` | Local email/password authentication remains independent |
| **Resend Email API** | Password reset & email verification mail | `server/utils/email.js` | Logs warning and returns `{ success: false }` in dev without crashing API calls |
| **LeetCode / GFG / Codeforces** | Opt-in external solve verification | `services/verification/` | Disabled by default (`false`); transitions ownership to `MANUAL_REVIEW` when unavailable |
| **CareerQuant Stats API** | Cross-app difficulty solve count integration | `middleware/externalApiKey.js`, `utils/corsConfig.js` | Fails closed (`503`) if `CAREERQUANT_API_KEY` is unset |

---

## 1. Cloudflare R2 Object Storage (`server/config/r2.js`)

Cloudflare R2 provides S3-compatible zero-egress storage for two distinct workloads:

1. **Interactive Visualizer HTML Bundles** (`R2_BUCKET_NAME`, streamed via `/api/visualizers/render/:slug` with CSP sandboxing).
2. **Public User Profile Pictures** (`R2_AVATARS_BUCKET_NAME`, served directly over HTTPS via `R2_PUBLIC_URL` CDN).

### Configuration Variables

```env
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_primary_token_key_id
R2_SECRET_ACCESS_KEY=your_primary_token_secret
R2_BUCKET_NAME=careerquant-visualizers

# Dedicated public bucket & scoped credentials for profile pictures (optional overrides)
R2_AVATARS_BUCKET_NAME=careerquant-avatars
R2_AVATARS_ACCESS_KEY_ID=your_avatars_token_key_id
R2_AVATARS_SECRET_ACCESS_KEY=your_avatars_token_secret
R2_PUBLIC_URL=https://cdn.careerquant.in
```

### Core Storage Operations

| Function | S3 SDK Command | Notes |
| :--- | :--- | :--- |
| `uploadToR2({ key, body, contentType, cacheControl, bucket })` | `PutObjectCommand` | Avatars write `image/webp` with `CacheControl: public, max-age=31536000, immutable` |
| `getFromR2(key)` | `GetObjectCommand` | Streams standalone HTML visualizer assets to `/api/visualizers/render/:slug` |
| `deleteFromR2({ key, bucket })` | `DeleteObjectCommand` | Failed avatar deletions are queued in `PendingR2Deletion` and retried every 10 minutes |
| `checkR2Connection()` | `HeadBucketCommand` | Used by Admin Visualizer diagnostics (`GET /api/admin/visualizers/r2-status`) |

> [!WARNING]
> Do **not** use `*.r2.dev` development URLs for `R2_PUBLIC_URL` in production—the backend rejects `.r2.dev` avatar delivery URLs when `NODE_ENV=production`. See the [R2 Profile Picture Setup Guide](./profile-picture-r2-setup.md) for custom CDN domain instructions.

---

## 2. MongoDB Atlas (`server/config/db.js`)

Provides primary document storage, compound uniqueness constraints, and TTL-indexed rate-limit tracking.

```javascript
// server/config/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
  const conn = await mongoose.connect(process.env.MONGO_URI);
  console.log(`MongoDB Connected: ${conn.connection.host}`);
};
```

- Uses `MONGO_URI` in `server/.env` (note: **not** `MONGODB_URI`).
- Enforces partial unique indexes (`CodingPlatformConnection` verified handles), canonical progress uniqueness (`UserProblemProgress`), and TTL automatic expiry (`RateLimitBucket`).

---

## 3. Resend Transactional Email (`server/utils/email.js`)

Delivers password recovery (`15m` expiry) and email verification (`30m` expiry) links using links built from `CLIENT_URL`.

| Variable | Description |
| :--- | :--- |
| `RESEND_API_KEY` | API key generated from [resend.com](https://resend.com) |
| `EMAIL_FROM` | Verified sender identity (e.g., `DSA Sheet <noreply@yourdomain.com>`) |
| `CLIENT_URL` | Frontend origin used to construct `/reset-password/:token` URLs |

If `RESEND_API_KEY` is omitted during local development, `sendEmail` safely logs a warning and returns `{ success: false }` without throwing an unhandled promise rejection.

---

## 4. Google Identity OAuth 2.0

Supports one-click sign-in via `@react-oauth/google` on the client and cryptographic ID token validation on the server using `google-auth-library`.

```javascript
// server/routes/auth.js (POST /api/auth/google)
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const ticket = await googleClient.verifyIdToken({
  idToken: token,
  audience: process.env.GOOGLE_CLIENT_ID,
});
const { sub: googleId, email, name, picture, email_verified } = ticket.getPayload();
```

- Captures Google `picture` into `User.avatarUrl` as a fallback only if unset—custom uploaded `User.profilePicture` always takes precedence.
- Assigns a collision-free handle via `generateUniqueUsername()` on first login.
- Requires `VITE_GOOGLE_CLIENT_ID` in `client/.env` and `GOOGLE_CLIENT_ID` in `server/.env`.

---

## 5. External Submission Verification (`server/services/verification/`)

Pluggable adapter architecture behind `ExternalVerificationService` that verifies accepted coding submissions independently on demand—never storing user passwords, cookies, or bypassing CAPTCHAs.

| Adapter | Feature Flag (Default) | Target Endpoint & Mechanism | Limitations & Policy |
| :--- | :--- | :--- | :--- |
| **LeetCode** (`LeetCodeVerificationAdapter.js`) | `LEETCODE_VERIFICATION_ENABLED` (`false`) | `POST https://leetcode.com/graphql` (`matchedUser.profile.aboutMe` + `recentAcSubmissionList`) with `leetcode.com` Referer/Origin headers | Unofficial GraphQL API (~20 recent AC submissions); Cloudflare/ToS restricted without authorization |
| **GeeksforGeeks** (`GFGVerificationAdapter.js`) | `GFG_VERIFICATION_ENABLED` (`false`) | `POST https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/` & public profile page | Queries current and previous IST months (+ summary fallback); parses naive timestamps as IST (`+05:30`); legacy routes may require auth |
| **Codeforces** (`CodeforcesVerificationAdapter.js`) | `CODEFORCES_VERIFICATION_ENABLED` (`false`) | Official `codeforces.com/api/user.info` & `user.status` (`verdict === 'OK'`, count `100`) | Normalizes problemset/contest/gym URLs to `<contestId>-<indexLower>` (e.g. `4-a`) |

### Security & Timing Rules

- **On-Demand Per-Problem Checks**: No bulk profile sync exists. Calling `POST /api/problems/:problemId/verify` inspects only the target problem's canonical slug.
- **24-Hour Recency Window**: Submissions must satisfy `SUBMISSION_MAX_AGE_HOURS=24` (with 15-minute forward clock-skew tolerance) and must not appear in `resetSubmissionIds` from prior unticks.
- **No SSRF**: Upstream base URLs are hardcoded in `server/utils/verificationConfig.js`; user-submitted URLs are never fetched.
- **Graceful Ownership Fallback**: When automated bio verification is disabled or blocked upstream, ownership verification transitions cleanly to admin `MANUAL_REVIEW`.
- **Diagnostics**: Structured `[verification]` console logs (redacting credentials) record slug-match and recency rejections.

---

## 6. CareerQuant External Stats API & CORS

Exposes lightweight solved summary statistics for companion CareerQuant properties at `GET /api/auth/stats/:username`:

- Protected by `requireExternalApiKey` (`server/middleware/externalApiKey.js`) requiring matching header `x-api-key: <CAREERQUANT_API_KEY>` (returns `503` if unconfigured).
- Governed by `createStatsCorsOptions` (`server/utils/corsConfig.js`) combining `CAREERQUANT_ALLOWED_ORIGINS` and `CORS_ALLOWED_ORIGINS`.
