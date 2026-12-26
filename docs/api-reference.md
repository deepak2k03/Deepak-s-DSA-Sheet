# API Reference

This document provides a comprehensive specification of all REST endpoints exposed by the DSA Sheet Express server.

All endpoints are prefixed with `/api`. Protected routes require an `Authorization: Bearer <jwt_token>` header.

---

## 1. Authentication & User Profile (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Public | Register with unique handle (`username`), `email`, and `password`. |
| `POST` | `/api/auth/login` | Public | Authenticate with `email` and `password`. Returns JWT and user payload. |
| `POST` | `/api/auth/google` | Public | Verify Google OAuth ID token, capture OAuth `avatarUrl` fallback if unset, and authenticate or register user. |
| `POST` | `/api/auth/request-password-reset` | Public | Request a reset token delivered via Resend email. |
| `POST` | `/api/auth/reset-password/:token` | Public | Reset account password using verified token. |
| `POST` | `/api/auth/request-email-verification`| Auth | Trigger email verification link. |
| `POST` | `/api/auth/verify-email` | Auth | Verify user email address with code. |
| `GET` | `/api/auth/me` | Auth | Fetch currently authenticated user profile and solved progress. |
| `GET` | `/api/auth/username-available` | Public | Check handle validity and availability (`?username=...`). |
| `PATCH` | `/api/auth/username` | Auth | Update the authenticated user's unique handle (`{ username }`). |
| `PATCH` | `/api/auth/platform-profiles` | Auth | Save or clear coding platform usernames (`{ platform, username }` or `{ platformProfiles }`). |
| `GET` | `/api/auth/stats/:username` | API Key (`x-api-key`) | Lightweight summary of sheet totals and solved counts (`Easy`/`Medium`/`Hard`), protected by `CAREERQUANT_API_KEY` and restricted CORS. |
| `GET` | `/api/auth/profile/:username` | Public | Fetch public user profile and full topic-wise breakdown of solved problems. |
| `GET` | `/api/auth/leaderboard` | Public | Retrieve cached global rankings, levels, solved stats, and sanitized avatar fields (`profilePicture`, `avatarUrl`). |

---

## 1.1 User Profile Pictures (`/api/users`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `PUT` | `/api/users/me/profile-picture` | Auth | Upload/replace profile picture (`multipart/form-data` field `image`, max 5 MB). Validates signature + non-animated format via Sharp, converts to `256×256` WebP (`<= 60 KB`), uploads to Cloudflare R2 with versioned UUID key, updates `User.profilePicture`, and removes prior custom R2 object. Rate-limited (5/hour, 20/day). |
| `DELETE` | `/api/users/me/profile-picture` | Auth | Clear authenticated user's custom `profilePicture` reference and delete the R2 object while preserving OAuth `avatarUrl` fallback. |

---

## 2. Problems & Progress Tracking (`/api/problems`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/problems/all` | Public | Fetch all non-deleted problems. Uses in-memory caching. |
| `POST` | `/api/problems/add` | Admin | Add a new problem to the catalog (clears problem cache). Requires `auth` and `adminOnly`. |
| `GET` | `/api/problems/single/:id` | Public | Fetch a single problem by ID or problemNumber. |
| `GET` | `/api/problems/potd` | Public | Fetch the active Problem of the Day challenge. |
| `GET` | `/api/problems/:topic` | Public | Fetch problems belonging to a canonical topic slug. |
| `POST` | `/api/problems/sync` | Auth | Toggle personal `SELF_REPORTED` completion for non-LeetCode/GFG/Codeforces problems (`403 VERIFICATION_REQUIRED` for unverified LeetCode/GFG/Codeforces problems) or untick any completed problem (clears verification evidence and requires solving again within 24h to re-verify). |
| `GET` | `/api/problems/:problemId/verification` | Auth | Retrieve external verification status, platform mappings, and evidence for a problem. |
| `POST` | `/api/problems/:problemId/verify` | Auth | Verify that specific single problem on demand (submission must be accepted within the last 24 hours; never syncs other problems). |
| `POST` | `/api/problems/sync-revision` | Auth | Toggle problem revision bookmark. |
| `POST` | `/api/problems/sync-note` | Auth | Save personal user notes/markdown for a specific problem. |

---

## 2.1 Coding Profiles & External Verification (`/api/coding-profiles`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/coding-profiles` | Auth | Fetch connected LeetCode, GFG, and Codeforces accounts, provider flags, and pending challenges. |
| `POST` | `/api/coding-profiles/connect` | Auth | Link a LeetCode, GFG, or Codeforces handle (`{ platform, username }`) in unverified state. |
| `POST` | `/api/coding-profiles/verify-ownership/start` | Auth | Issue a short-lived single-use `CQ-VERIFY-XXXXXX` verification token (`15m` TTL). |
| `POST` | `/api/coding-profiles/verify-ownership` | Auth | Verify public profile/bio token via adapter or queue for admin `MANUAL_REVIEW` when disabled/unavailable. |
| `DELETE` | `/api/coding-profiles/:id` | Auth | Disconnect a linked account, suspend its evidence eligibility, and recalculate leaderboard scores. |

---

## 3. Topics & Taxonomy (`/api/topics`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/topics` | Public | List all active topics sorted by display order with canonical slugs. |

---

## 4. Visualizers (`/api/visualizers`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/visualizers` | Public | List published visualizers with optional `topic`, `difficulty`, `tag` filters. |
| `GET` | `/api/visualizers/stats` | Public | Retrieve high-level visualizer metrics (total count, views, categories). |
| `GET` | `/api/visualizers/categories`| Public | Fetch visualizer taxonomy categories. |
| `GET` | `/api/visualizers/:slug` | Public | Fetch visualizer metadata by slug and increment view count. |
| `GET` | `/api/visualizers/render/:slug` | Public | Stream or proxy the sandboxed HTML code for the visualizer. |

---

## 5. Admin Control Center (`/api/admin`)

*All admin endpoints require an authenticated user with `role: "admin"`.*

### 5.1 Platform Overview & Auditing
- `GET /api/admin/overview`: Aggregate counts of users, topics, problems, visualizers, and submission metrics.
- `GET /api/admin/audit-logs`: Paginated audit logs with actor info, action type, and JSON difference payload.

### 5.2 Topic Management
- `GET /api/admin/topics`: Retrieve all topics including hidden and soft-deleted items.
- `POST /api/admin/topics`: Create a new topic (`name`, `slug`, `description`, `icon`, `difficulty`).
- `PUT /api/admin/topics/reorder`: Update display ordering array.
- `PUT /api/admin/topics/:topicId`: Update topic details and live status.
- `DELETE /api/admin/topics/:topicId`: Soft-delete topic.
- `POST /api/admin/topics/:topicId/restore`: Restore soft-deleted topic.

### 5.3 Problem Bank Management
- `GET /api/admin/problems`: Retrieve problems with pagination, topic, difficulty, status, and media filters.
- `GET /api/admin/problems/list-minimal`: Lightweight problem ID and title list for linking visualizers and POTD.
- `POST /api/admin/problems`: Create a new problem. Automatically invalidates problem cache.
- `PUT /api/admin/problems/reorder`: Update problem order indices.
- `PUT /api/admin/problems/:problemId`: Update problem details (links, difficulty, topic, visualizer slug).
- `DELETE /api/admin/problems/:problemId`: Soft-delete problem (`isDeleted: true`).
- `POST /api/admin/problems/:problemId/restore`: Restore problem to active catalog.

### 5.4 Visualizer Management
- `GET /api/admin/visualizers`: List visualizers with full metadata and R2 storage status.
- `POST /api/admin/visualizers`: Create visualizer via file upload (HTML/JS) or code payload.
- `PUT /api/admin/visualizers/:id`: Update visualizer metadata, topic/problem association, status, and optional HTML file replacement (supports both `application/json` and `multipart/form-data`).
- `PATCH /api/admin/visualizers/:id/status`: Toggle publishing status (`available`, `unavailable`).
- `GET /api/admin/visualizers/:id/code`: Retrieve raw HTML/JavaScript code from storage or database.
- `PUT /api/admin/visualizers/:id/code`: Update raw visualizer code directly.
- `DELETE /api/admin/visualizers/:id`: Soft-delete or archive visualizer.
- `GET /api/admin/visualizers/r2-status`: Healthcheck connection to Cloudflare R2 bucket.

### 5.5 User & Access Management
- `GET /api/admin/users`: Search and list registered users with pagination, role filters, and lockout states.
- `PATCH /api/admin/users/:userId`: Update user role (`user`, `admin`) or unlock locked account.

### 5.6 POTD & Leaderboard Settings
- `POST /api/admin/potd`: Schedule or assign Problem of the Day for a given date.
- `GET /api/admin/leaderboard/settings`: Get current leaderboard scoring parameters.
- `PUT /api/admin/leaderboard/settings`: Update scoring weights and formulas.
- `POST /api/admin/leaderboard/refresh`: Force clear leaderboard in-memory cache and recompute rankings.

### 5.7 External Verification & Mappings
- `GET /api/admin/verification/overview`: Provider flags, pending manual reviews, 24h failure count, and unmapped problem count.
- `POST /api/admin/verification/providers`: Toggle `LEETCODE` / `GFG` / `CODEFORCES` verification flags and cooldown seconds.
- `GET /api/admin/verification/connections`: List connected platform accounts with ownership filters.
- `PATCH /api/admin/verification/connections/:connectionId/review`: Approve manual ownership or revoke connection & suspend its leaderboard evidence.
- `GET /api/admin/verification/sync-logs`: Inspect user synchronization outcomes and errors.
- `GET /api/admin/verification/evidence`: Browse verified submission evidence records.
- `PATCH /api/admin/verification/evidence/:evidenceId/revoke`: Revoke fraudulent verified evidence and recompute user leaderboard eligibility.
- `PUT /api/admin/verification/problems/:problemId/mappings`: Override or fix `externalReferences` for a problem.

