# API Reference

> **Related Docs:** [Architecture](./architecture.md) · [Authentication](./authentication.md) · [Data Flow](./data-flow.md) · [Database Schema](./database-schema.md)

This reference specifies all REST endpoints exposed by the **DSA Sheet** Express API (`server/`).

---

## Conventions & Headers

- **Base Prefix**: `/api` (e.g., `https://api.example.com/api/problems/all`).
- **Authenticated Requests (`Auth`)**: Include the JWT using either header:
  ```http
  Authorization: Bearer <jwt_token>
  x-auth-token: <jwt_token>
  ```
- **Admin Requests (`Admin`)**: Requires `Auth` plus `user.role === 'admin'`.
- **Error Envelope & Status Codes**:

| Status | Meaning | Example Payload |
| :--- | :--- | :--- |
| `400` | Validation or malformed payload error | `{ "msg": "Password must be at least 8 characters long." }` |
| `401` | Missing, expired, or revoked JWT | `{ "msg": "No token, authorization denied" }` |
| `403` | Insufficient role permissions or verification required | `{ "msg": "Verification required...", "errorCode": "VERIFICATION_REQUIRED" }` |
| `404` | Resource or user handle not found | `{ "msg": "Problem not found" }` |
| `413` | Uploaded image exceeds 5 MB limit | `{ "success": false, "msg": "Image size must be less than or equal to 5 MB." }` |
| `429` | Rate-limit or cooldown window triggered | `{ "msg": "Too many requests. Please try again later." }` (includes `Retry-After`) |
| `503` | External API integration key missing on server | `{ "msg": "Stats API is not configured" }` |

> [!NOTE]
> Global requests are guarded by `globalRateLimiter` (`600` req/min per IP). Authentication endpoints additionally enforce `authRateLimiter` (`20` req/15 min per IP).

---

## 1. Health & Diagnostics (`/api`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Lightweight readiness probe returning `{ status: "ok", version }`. |

---

## 2. Authentication, Profiles & Leaderboard (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Public | Register with unique handle (`username`), `email`, and `password` (`>= 8` chars). |
| `POST` | `/api/auth/login` | Public | Authenticate with `{ email, password }`; enforces 5-attempt lockout (`15m`). Returns `{ token, user }`. |
| `POST` | `/api/auth/google` | Public | Verify Google ID `{ token }`, capture Google `avatarUrl` if unset, and return `{ token, user }`. |
| `POST` | `/api/auth/request-email-verification` | Public | Generate a SHA-256 hashed 30-minute verification token and dispatch verification email (`{ email }`). |
| `POST` | `/api/auth/verify-email` | Public | Verify email ownership with `{ email, token }`. |
| `POST` | `/api/auth/request-password-reset` | Public | Dispatch a 15-minute password reset email (`{ email }`); returns a generic success message. |
| `POST` | `/api/auth/reset-password/:token` | Public | Reset password with `{ newPassword }` (`>= 8` chars), incrementing `tokenVersion`. |
| `GET` | `/api/auth/me` | Auth | Return sanitized authenticated user, unified manual+verified `solvedHistory`, streaks (`currentStreak`, `maxStreak`), `problemProgress`, solved counts, notes, and revisions. |
| `GET` | `/api/auth/username-available` | Public | Check handle validity and availability (`?username=...`). |
| `PATCH` | `/api/auth/username` | Auth | Update the authenticated user's handle (`{ username }`). |
| `PATCH` | `/api/auth/platform-profiles` | Auth | Save or clear external coding handles (`{ platform, username }` or `{ platformProfiles }`). |
| `GET` | `/api/auth/leaderboard` | Public | Return ranked learners (verified-only scores, combined manual+verified streaks), top-3 podium, summary metrics, optional `?nearby=1` 3-row surrounding `nearbyUsers` slice for the JWT user, and sanitized avatars. |
| `GET` | `/api/auth/stats/:username` | API Key | Return difficulty-wise solved/total counts guarded by `x-api-key: <CAREERQUANT_API_KEY>` & strict CORS. |
| `GET` | `/api/auth/profile/:username` | Public | Return sanitized public profile, unified manual+verified `solvedHistory` & streaks, and topic-wise solved breakdown for a learner. |
| `GET` | `/api/auth/profile/:username/submissions` | Public | Return reverse-chronological submission history (`?page=1&limit=10`, max `50`) with optional read-only filters (`search`, `platform`, `status`, `dateFrom`, `dateTo`, `sort`), `availablePlatforms`, problem/topic metadata, verification provenance, and pagination. |

<details>
<summary>Example: Auth Session Response & Stats API Payload</summary>

```json
// POST /api/auth/login -> 200 OK
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "69b62455a88f17b5952019f8",
    "username": "deepak_2k03",
    "role": "user",
    "profilePicture": {
      "url": "https://cdn.careerquant.in/profile-pictures/69b62455a88f17b5952019f8/uuid.webp",
      "updatedAt": "2026-12-26T20:00:31.139Z"
    }
  }
}
```

```json
// GET /api/auth/stats/deepak_2k03 (x-api-key header) -> 200 OK
{
  "username": "deepak_2k03",
  "totalQuestions": 450,
  "solvedTotal": 84,
  "easy": { "solved": 42, "total": 150 },
  "medium": { "solved": 35, "total": 200 },
  "hard": { "solved": 7, "total": 100 }
}
```

</details>

---

## 3. Profile Picture Management (`/api/users`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `PUT` | `/api/users/me/profile-picture` | Auth | Upload/replace custom avatar (`multipart/form-data`, field `image`, max `5 MB`). Validates magic bytes, rejects animated images, encodes `256×256` WebP (`<= 60 KB`), uploads to R2, and cleans up old object. |
| `DELETE` | `/api/users/me/profile-picture` | Auth | Clear `User.profilePicture` and delete the custom R2 object while preserving OAuth `avatarUrl` fallback. |

> [!IMPORTANT]
> Profile picture modifications are rate-limited in MongoDB (`RateLimitBucket`) at **5/hour** and **20/day** per authenticated user (plus **20/hour** per IP).

---

## 4. Problems & Progress Tracking (`/api/problems`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/problems/all` | Public | Return all non-deleted problems ordered by `(order, id)`. Uses `problemCache`. |
| `POST` | `/api/problems/add` | Admin | Create a problem (`id`, `title`, `link`, `difficulty`, `topic`) and clear `problemCache`. |
| `GET` | `/api/problems/single/:id` | Public | Fetch single problem by numeric `id`. |
| `GET` | `/api/problems/potd` | Public | Return today's scheduled POTD (`YYYY-MM-DD` UTC), auto-picking a random active problem if unset. |
| `GET` | `/api/problems/:topic` | Public | Fetch active problems matching normalized `getCanonicalTopicSlug(topic)`. |
| `GET` | `/api/problems/:problemId/verification` | Auth | Fetch problem completion state, `externalReferences`, and saved `ProblemVerificationEvidence`. |
| `POST` | `/api/problems/:problemId/verify` | Auth | Live-verify acceptance within last 24h for a single problem via connected LeetCode/GFG/Codeforces account. |
| `POST` | `/api/problems/sync` | Auth | Toggle `SELF_REPORTED` solve for non-LC/GFG/CF problems, or untick any completed problem (`403 VERIFICATION_REQUIRED` for unverified LC/GFG/CF), refreshing `solvedHistory` and invalidating leaderboard cache. |
| `POST` | `/api/problems/sync-revision` | Auth | Toggle a problem inside `User.revisionProblems`. |
| `POST` | `/api/problems/sync-note` | Auth | Create, update, or clear a personal markdown note in `User.problemNotes`. |

---

## 5. Coding Profiles & Account Ownership (`/api/coding-profiles`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/coding-profiles` | Auth | Return provider feature flags, `submissionMaxAgeHours`, active connections, and pending challenges. |
| `POST` | `/api/coding-profiles/connect` | Auth | Link a `LEETCODE`, `GFG`, or `CODEFORCES` handle (`{ platform, username }`) in `UNVERIFIED` state. |
| `POST` | `/api/coding-profiles/verify-ownership/start` | Auth | Issue a single-use `CQ-VERIFY-XXXXXX` token (`15m` TTL) bound to user & handle. |
| `POST` | `/api/coding-profiles/verify-ownership` | Auth | Verify bio/profile token via adapter, or transition to `MANUAL_REVIEW` when disabled/unavailable. |
| `DELETE` | `/api/coding-profiles/:id` | Auth | Disconnect connection, suspend its `ProblemVerificationEvidence`, and recalculate leaderboard eligibility. |

---

## 6. Topics & Resume Progress (`/api/topics`, `/api/progress`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/topics` | Public | Return all active, non-deleted topics sorted by `order` with computed `problemCount` and `firstProblemId`. |
| `GET` | `/api/progress/resume` | Auth | Return overall sheet progress (`solved`, `total`, `percentage`), `learningState` (`NOT_STARTED \| IN_PROGRESS \| CONTINUE_NEXT_TOPIC \| COMPLETED \| EMPTY`), `ctaLabel`, `hasReliableActivity`, `recommendedTopic`, up to 5 `recentTopics`, and per-topic `topicProgress` map. |

---

## 7. Visualizers (`/api/visualizers`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/visualizers` | Public | Filter catalog by `category`, `difficulty`, `type`, `topic`, or search `q`. |
| `GET` | `/api/visualizers/stats` | Public | Return aggregate counts across algorithms, data structures, and problem visualizers. |
| `GET` | `/api/visualizers/categories` | Public | List visualizer taxonomy categories. |
| `GET` | `/api/visualizers/:slug` | Public | Return metadata for `:slug` (or synthesize dynamically for `problem-<id>` slugs) plus `renderUrl`. |
| `GET` | `/api/visualizers/render/:slug` | Public / Preview | Stream standalone HTML from R2 or local fallback with CSP sandbox headers (drafts require header Admin JWT or a 5-minute single-slug `?previewToken=`). |

---

## 8. Admin Control Center (`/api/admin`)

All routes under `/api/admin` require both `auth` and `adminOnly` middlewares, and record audit trails via `writeAuditLog()`.

### 8.1 Platform Overview & Audit Logs

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | Aggregate user, active user, admin, topic, problem, visualizer, solved, and pending verification counts; active POTD; configurable timeframe trends (`?days=7\|14\|30` including `solvesByDay`, `newUsersByDay`, `activeUsersByDay`, KPI sparklines, `topTopics`); and recent platform/verification activity events. |
| `GET` | `/api/admin/audit-logs` | Paginated timeline of admin mutations with actor email, action, entity, IP, and JSON metadata. |

### 8.2 Topics & Problem Bank

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/topics` | List all topics including hidden and soft-deleted items with search/status pagination. |
| `POST` | `/api/admin/topics` | Create a new curriculum topic. |
| `PUT` | `/api/admin/topics/reorder` | Batch-update topic `order` indices. |
| `PUT` | `/api/admin/topics/:topicId` | Update topic metadata, difficulty, icon, or visibility (`isActive`). |
| `DELETE` | `/api/admin/topics/:topicId` | Soft-delete topic (`isDeleted: true`). |
| `POST` | `/api/admin/topics/:topicId/restore` | Restore a soft-deleted topic. |
| `GET` | `/api/admin/problems` | Paginated problem list with topic, difficulty, status, search, and media filters. |
| `GET` | `/api/admin/problems/list-minimal` | Lightweight `(id, title, topic, difficulty)` list for POTD and visualizer selectors. |
| `POST` | `/api/admin/problems` | Create problem, auto-extract `externalReferences`, and call `clearProblemsCache()`. |
| `PUT` | `/api/admin/problems/reorder` | Batch-update problem `order` indices and invalidate problem cache. |
| `PUT` | `/api/admin/problems/:problemId` | Update problem metadata, approaches, links, or visualizer mapping. |
| `DELETE` | `/api/admin/problems/:problemId` | Soft-delete problem (`isDeleted: true`) and clear problem cache. |
| `POST` | `/api/admin/problems/:problemId/restore` | Restore soft-deleted problem and clear problem cache. |

### 8.3 Visualizers & Cloudflare R2 Storage

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/visualizers/r2-status` | Verify Cloudflare R2 connectivity (`HeadBucketCommand`). |
| `GET` | `/api/admin/visualizers/categories` | List all visualizer categories. |
| `POST` | `/api/admin/visualizers/categories` | Create a visualizer category. |
| `DELETE` | `/api/admin/visualizers/categories/:id` | Delete a custom category. |
| `GET` | `/api/admin/visualizers` | List all visualizers (Algorithms, Data Structures, Sheet Problems) including R2 status. |
| `POST` | `/api/admin/visualizers` / `/upload` | Create visualizer (metadata, optional `previewPreset` card thumbnail override) and upload HTML bundle (`multipart/form-data` or code payload). |
| `PUT` | `/api/admin/visualizers/:id` | Update visualizer metadata, parameters, `previewPreset`, and optional HTML file replacement (JSON or multipart). |
| `PUT` | `/api/admin/visualizers/:id/upload` | Replace standalone HTML animation file in R2. |
| `PATCH` | `/api/admin/visualizers/:id/status` | Toggle visibility status (`available` / `unavailable`). |
| `POST` | `/api/admin/visualizers/:idOrSlug/preview-token` | Issue a 5-minute single-slug draft `previewToken` for iframe rendering. |
| `GET` | `/api/admin/visualizers/:id/code` | Fetch raw HTML source code from R2 or local file. |
| `PUT` | `/api/admin/visualizers/:id/code` | Update HTML source code directly in R2 / local storage. |
| `DELETE` | `/api/admin/visualizers/:id` | Soft-delete visualizer. |

### 8.4 Users, POTD, Leaderboard & Verification Console

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/users` | Search, paginate, and filter users by role (`admin`, `user`) and active status. |
| `PATCH` | `/api/admin/users/:userId` | Update `role` or `isActive` access state (blocks self-demotion/self-lockout). |
| `POST` | `/api/admin/potd` | Schedule or override daily POTD problem, description, focus area, and estimated time. |
| `GET` | `/api/admin/leaderboard/settings` | Fetch leaderboard visibility, tie-breaker, and cache TTL settings. |
| `PUT` | `/api/admin/leaderboard/settings` | Update leaderboard settings and invalidate cache. |
| `POST` | `/api/admin/leaderboard/refresh` | Force purge `leaderboardCache` and return freshly recomputed standings. |
| `GET` | `/api/admin/verification/overview` | Fetch provider flags, pending manual reviews count, 24h failures, and unmapped problems count. |
| `POST` | `/api/admin/verification/providers` | Toggle `LEETCODE` / `GFG` / `CODEFORCES` feature flags and `syncCooldownSeconds`. |
| `GET` | `/api/admin/verification/connections` | Browse connected coding platform accounts with ownership filters. |
| `PATCH` | `/api/admin/verification/connections/:connectionId/review` | Approve manual ownership (`APPROVE`) or revoke connection and suspend evidence (`REVOKE`). |
| `GET` | `/api/admin/verification/sync-logs` | Paginated verification synchronization logs filtered by status. |
| `GET` | `/api/admin/verification/evidence` | Paginated audit view of problem verification evidence. |
| `PATCH` | `/api/admin/verification/evidence/:evidenceId/revoke` | Revoke invalid verification evidence and recompute user eligibility. |
| `PUT` | `/api/admin/verification/problems/:problemId/mappings` | Override canonical `externalReferences` slugs for LeetCode, GFG, or Codeforces. |
