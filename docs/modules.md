# Application Modules

> **Related Docs:** [Architecture](./architecture.md) · [Directory Structure](./directory-structure.md) · [Data Flow](./data-flow.md) · [API Reference](./api-reference.md)

This document breaks down the functional responsibilities of each frontend page, reusable UI module, backend route file, and service layer across the codebase.

---

## 1. Client Modules (`client/src/`)

### 1.1 Contexts, Routing & State Utilities

| Module | Responsibility |
| :--- | :--- |
| **`utils/auth.ts`** | Stores/clears JWT `token` and serialized `user` in `localStorage`, updates solved/avatar/handle snapshots via `updateStoredUser()`, and broadcasts cross-component sync via `AUTH_STATE_EVENT`. |
| **`contexts/ThemeContext.tsx`** | Manages dark/light theme preference (`localStorage`), syncs the `.dark` class on `<html>`, and exposes `useTheme()`. |
| **`contexts/ToastContext.tsx`** | Lightweight toast notification provider (`success`, `error`) using theme CSS variables. |
| **`components/AdminRoute.tsx`** | Enforces authentication, active account state, and `role === 'admin'` before rendering `/admin`. |
| **`components/ErrorBoundary.tsx`** | Wraps top-level routes in `App.tsx` with crash recovery actions (`Reload Page`, `Go Home`). |

### 1.2 Public Pages & Practice Workspace

| Page Module | Primary Features |
| :--- | :--- |
| **`HomePage.tsx`** | Interactive `DSAConquestAnimation` topic diagram, 4 capability highlight chips (`Pattern Tracks`, `Visualizers`, `Daily POTD`, `Verified Solves`), live 4-column platform metrics, and roadmap navigation. |
| **`Topics.tsx`** | Searchable, difficulty-filterable topic catalog with session-cached initial load and `IntersectionObserver` progressive batch rendering (12 cards per batch). |
| **`TopicPage.tsx`** | Topic problem table & mobile card list featuring difficulty/status/search filters, revision bookmarks, markdown notes portal, platform identification via `resolveProblemPlatformInfo()`, manual toggles for unverified judges, and per-problem verification (`POST /api/problems/:problemId/verify`, 24-hour acceptance rule) for LeetCode, GFG, and Codeforces. |
| **`POTDPage.tsx`** | Daily Problem of the Day interface with live UTC midnight countdown timer, problem metadata badges, solution/tutorial/visualizer links, and external judge launch. |
| **`SolutionPage.tsx`** | Displays problem metadata, toggleable interactive visualizers or YouTube video embeds, collapsible algorithmic approaches, complexity summaries, and syntax-highlighted `CodeBlock` tabs. |
| **`VisualizersPage.tsx`** | 3-pillar visualizer browser (`Algorithms`, `Data Structures`, `Sheet Problems`) with URL-synced query parameters, `/` search shortcut, difficulty toggle, grid/list switch, and pagination. |
| **`VisualizerDetailPage.tsx`** | Side-by-side studio embedding `VisualizerFrame` alongside tabbed metadata (`Overview`, `Operations`, `Related`), plus Coming Soon fallback for unpublished drafts. |
| **`LeaderboardPage.tsx`** | Competitive rankings built exclusively from verified problem completions, displaying top-3 ribbon medal podium cards, search, `All Time` / `This Week` / `This Month` period filters, policy notice, and `UserSolvedProblemsModal`. |
| **`ProfilePage.tsx`** | Personal (`/profile`) and public (`/profile/:username`) profile workspace featuring `UserAvatar` upload/crop controls, inline `@username` handle editor, `RecentSubmissionsModal` trigger (`Recent Submissions`), `CodingProfilesCard`, solved/verified difficulty breakdown, month-by-month 12-month activity heatmap with year selector, and dual-pane solved problem explorer. |
| **`LoginPage.tsx`, `RegisterPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`** | Email/password forms, live `@username` availability feedback on registration, password visibility toggles, and Google Identity OAuth sign-in. |
| **`SupportCreatorPage.tsx`** | Direct UPI QR display and one-click copyable UPI ID. |

### 1.3 Key Shared Components

- **`UserAvatar.tsx` & `ProfilePictureCropModal.tsx`**: Enforces avatar display priority (`profilePicture.url` → OAuth `avatarUrl` → deterministic initials fallback with broken-image recovery and lazy loading) paired with `react-easy-crop` 1:1 circular cropping and `imageCrop.ts` Canvas WebP compression.
- **`RecentSubmissionsModal.tsx` & `RecentSubmissionsView.tsx`**: Shared portal modal and view fetching `GET /api/auth/profile/:username/submissions` in pages of 10 submissions with alternating striped rows, clickable problem links, relative timestamps with hover full-date tooltips, and session page caching. Used on `ProfilePage` and as a toggleable tab in `UserSolvedProblemsModal`.
- **`CodingProfilesCard.tsx`**: Manages 10 external coding handles (`LeetCode`, `CodeStudio`, `GeeksForGeeks`, `InterviewBit`, `CodeChef`, `CodeForces`, `HackerRank`, `HackerEarth`, `AtCoder`, `AlgoMaster`) plus ownership verification challenges (`CQ-VERIFY` bio tokens) for LeetCode, GFG, and Codeforces. Note: does not provide bulk submission sync controls—each problem is verified individually on its topic page.
- **`VisualizerFrame.tsx`**: Isolates interactive HTML animations inside a sandboxed iframe with loading spinner, error fallback, auto-fit scaling, reload button, and fullscreen toggle.

### 1.4 Admin Control Center (`pages/admin/`)

| Tab / Module | Responsibilities |
| :--- | :--- |
| **`AdminPage.tsx`** | Parent control shell orchestrating tab navigation, global feedback alerts, confirmations, and data loaders. |
| **`AdminOverviewTab.tsx`** | Summary KPIs (`Users`, `Active Users`, `Admins`, `Problems`, `Topics`, `Visualizers`, `Total Solves`), active POTD banner, and 7-day registration/solve charts. |
| **`AdminTopicsTab.tsx`** | Create/edit/reorder topics, filter by DSA pillar or soft-delete status, and jump directly to a topic's problems. |
| **`AdminProblemsTab.tsx`** | Dual-column Topic Explorer + Problem Management Hub with media/difficulty/status filters, topic reordering, and modals for approaches (`ProblemSolutionModal.tsx`) and visualizers. |
| **`AdminVisualizersTab.tsx`** | 3-pillar visualizer catalog, Cloudflare R2 bucket connection diagnostics, HTML file replacement, raw code editing, preview, and status publishing. |
| **`AdminUsersTab.tsx`** | Paginated user table with role toggles (`user` / `admin`) and active/disabled access controls (self-lockout protected). |
| **`AdminPOTDTab.tsx`** | Date-scheduled POTD selector with optional custom focus area, estimated time, description overrides, and live student-card preview. |
| **`AdminLeaderboardTab.tsx`** | Leaderboard toggles, podium/column visibility switches, deterministic tie-breakers, cache TTL config, and force cache refresh. |
| **`AdminVerificationTab.tsx`** | Provider feature flags (`LEETCODE`, `GFG`, `CODEFORCES`), manual ownership approvals/revocations, verified evidence audits, sync error logs, and `externalReferences` slug editor. |
| **`AdminAuditTab.tsx`** | Searchable, paginated administrative timeline displaying actor email, action, entity, timestamp, and collapsible JSON metadata diffs. |

---

## 2. Server Modules (`server/`)

### 2.1 Route Modules (`server/routes/`)

| Module | Base Path | Responsibilities |
| :--- | :--- | :--- |
| **`auth.js`** | `/api/auth` | Registration, login, brute-force lockout, Google OAuth, email verification, password resets, handle checks/updates, platform profile saves, public profiles, paginated submission history (`/profile/:username/submissions`), CareerQuant Stats API, and cached leaderboard queries. |
| **`users.js`** | `/api/users` | Authenticated `PUT /me/profile-picture` (multipart upload → Sharp WebP → R2 → atomic swap) and `DELETE /me/profile-picture`. |
| **`codingProfiles.js`** | `/api/coding-profiles` | Links coding accounts, issues CSPRNG `CQ-VERIFY` bio tokens, triggers adapter/manual ownership verification, and handles disconnection with eligibility suspension. |
| **`problems.js`** | `/api/problems` | Cached catalog reads, topic lookups, POTD retrieval/auto-selection, single-problem external verification, personal solve toggles, revision bookmarks, and problem notes. |
| **`topics.js`** | `/api/topics` | Active topic listing ordered by index with canonical slug metadata. |
| **`visualizers.js`** | `/api/visualizers` | Catalog filtering, category stats, slug metadata lookup (with dynamic `problem-<id>` resolution), and CSP-guarded HTML streaming from R2 or local fallbacks. |
| **`admin.js`** | `/api/admin` | Admin-only CRUD for topics, problems, visualizers (R2 upload/code edit), users, POTD scheduling, leaderboard settings, verification controls, and audit logs. |

### 2.2 Services & Core Utilities (`server/services/` & `server/utils/`)

- **`services/verification/ExternalVerificationService.js`**: Coordinates ownership verification, concurrency locks, cooldown enforcement, recent submission checks (24-hour acceptance window + post-untick `resetSubmissionIds` filtering), atomic `UserProblemProgress` / `ProblemVerificationEvidence` persistence, and `PlatformSyncLog` auditing.
- **`services/verification/adapters/`**: `BaseVerificationAdapter` plus provider implementations for `LeetCodeVerificationAdapter`, `GFGVerificationAdapter`, and `CodeforcesVerificationAdapter`.
- **`services/profilePictureProcessor.js`**: Validates binary image signatures (`JPEG`/`PNG`/`WebP` only), rejects animated images and pixel bombs (`> 6000×6000` or `> 25M` pixels), normalizes EXIF orientation, strips metadata, and compresses to `256×256` WebP (`<= 60 KB`).
- **`services/profilePictureStorage.js`**: Manages versioned uploads to Cloudflare R2 (`profile-pictures/{userId}/{uuid}.webp` with `CacheControl: public, max-age=31536000, immutable`), deletes superseded keys after DB updates, and runs `PendingR2Deletion` background retries every 10 minutes.
- **`utils/problemCache.js` & `utils/leaderboardCache.js`**: Low-latency in-memory caches invalidated on mutations.
- **`utils/leaderboardService.js`**: Aggregates verified completions (`leaderboardEligible: true && verificationStatus === 'VERIFIED'`), computes streaks/levels/periods, and enforces deterministic tie-breakers (`earliest_solve`, `account_age`, `alphabetical`).
- **`utils/rateLimiter.js` & `utils/profilePictureRateLimiter.js`**: Sliding-window in-memory limiters (`globalRateLimiter`, `authRateLimiter`) and MongoDB TTL-backed (`RateLimitBucket`) multi-instance limits for profile pictures.
- **`utils/audit.js`, `utils/email.js`, `utils/tokenSecurity.js`, `utils/externalProblemMapper.js`, `utils/corsConfig.js`, `utils/userStats.js`, `utils/platformProfiles.js`, `utils/username.js`, `utils/topics.js`**: Shared security, normalization, CORS, stats calculation, and integration helpers.
