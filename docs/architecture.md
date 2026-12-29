# System Architecture

> **Related Docs:** [Directory Structure](./directory-structure.md) · [Modules](./modules.md) · [Data Flow](./data-flow.md) · [API Reference](./api-reference.md) · [Database Schema](./database-schema.md)

This document describes the high-level architecture of the **DSA Sheet** platform, detailing system boundaries, technology tiers, caching behavior, and core architectural patterns.

---

## 1. Architectural Overview

DSA Sheet uses a decoupled client-server architecture designed for low-latency catalog browsing, sandboxed algorithm visualization, and verifiable submission-based leaderboard scoring.

| Tier | Runtime & Stack | Core Responsibility |
| :--- | :--- | :--- |
| **Presentation (`client/`)** | React 18, TypeScript, Vite 5, Tailwind CSS | SPA routing, CSS token theming, avatar cropping, iframe visualizer sandboxing, and admin workspace. |
| **Application (`server/`)** | Node.js, Express 5 (CommonJS) | REST API handlers, JWT/RBAC middleware, rate limiting, external verification orchestration, and image optimization (`sharp`). |
| **Persistence & Media** | MongoDB Atlas (Mongoose 9), Cloudflare R2 | Document storage, atomic progress records, TTL rate-limit buckets, HTML visualizer bundles, and CDN-backed `256×256` WebP avatars. |
| **External Services** | Google Identity, Resend, LeetCode / GFG / Codeforces | OAuth 2.0 ID token validation, transactional reset emails, and opt-in submission verification. |

```mermaid
graph TD
    subgraph Client["Client Tier (React SPA)"]
        UI["Pages and UI Components"]
        AuthSync["utils/auth.ts and AUTH_STATE_EVENT"]
        VisFrame["VisualizerFrame (Sandboxed Iframe)"]
        AdminView["Admin Control Center"]
    end

    subgraph Server["Application Tier (Express 5)"]
        Router["Express Route Modules"]
        Limiter["Rate Limiters (Memory and Mongo TTL)"]
        AuthMid["auth, adminOnly, and externalApiKey"]
        Cache["In-Memory Problem and Leaderboard Caches"]
        VerSvc["ExternalVerificationService"]
        ImgSvc["ProfilePictureProcessor and Storage"]
        AuditLogMid["Audit Logging Service"]
    end

    subgraph Storage["Data and Storage Tier"]
        Mongo["MongoDB Atlas"]
        R2["Cloudflare R2 Buckets"]
    end

    subgraph External["External Integrations"]
        Google["Google Identity OAuth 2.0"]
        Resend["Resend Email API"]
        Judges["LeetCode, GFG, and Codeforces"]
    end

    UI -->|"HTTPS / REST API"| Router
    AdminView -->|"Admin Endpoints"| Router
    UI --> AuthSync
    VisFrame -->|"Stream HTML + CSP"| Router

    Router --> Limiter
    Limiter --> AuthMid
    AuthMid --> Cache
    Cache --> Mongo
    Router --> VerSvc
    Router --> ImgSvc
    Router --> AuditLogMid
    AuditLogMid --> Mongo

    Router -->|"Verify ID Token"| Google
    Router -->|"Send Recovery Email"| Resend
    VerSvc -->|"Feature-Flagged API Checks"| Judges
    Router -->|"Visualizer Assets"| R2
    ImgSvc -->|"Avatar WebP Objects"| R2
```

---

## 2. Layer Breakdown

### 2.1 Presentation Tier (`client/`)

- **Framework & Tooling**: React 18, TypeScript, Tailwind CSS 3 (`darkMode: 'class'`), Lucide icons (`lucide-react`), bundled by Vite 5.
- **Session & Theme State**:
  - `utils/auth.ts` manages JWT storage (`localStorage`) and cross-component session updates via `AUTH_STATE_EVENT` (without requiring reloads or extra context providers).
  - `ThemeContext.tsx` and `ToastContext.tsx` provide light/dark CSS token synchronization and global toast notifications.
- **Routing & Performance**: `react-router-dom` with `React.lazy`, `Suspense`, and `AdminRoute.tsx` enforces route-level code splitting and admin gating.
- **Fault Isolation**: Top-level routes are wrapped by `ErrorBoundary.tsx` to catch unexpected rendering errors cleanly.
- **Asset Sandboxing**: `VisualizerFrame.tsx` embeds standalone HTML visualizers inside sandboxed iframes (`allow-scripts allow-same-origin allow-forms allow-modals`) streamed with strict Content Security Policy headers.

### 2.2 Application Tier (`server/`)

- **Middleware Pipeline**: Incoming requests pass through `express.json()`, allowlist-enforced CORS (`utils/corsConfig.js`), and the sliding-window `globalRateLimiter`.
- **Route Modules** mounted in `server/index.js`:

| Mount Prefix | Module | Scope |
| :--- | :--- | :--- |
| `/api/health` | `server/index.js` | Lightweight deployment health check |
| `/api/auth` | `routes/auth.js` | Local signup/login, Google OAuth, password recovery, user profiles, leaderboard, and Stats API |
| `/api/users` | `routes/users.js` | Authenticated WebP profile picture upload (`PUT`) and removal (`DELETE`) |
| `/api/coding-profiles` | `routes/codingProfiles.js` | Linked LeetCode/GFG/Codeforces connections and bio ownership challenges |
| `/api/problems` | `routes/problems.js` | Problem catalog, POTD resolution, single-problem verification, personal progress sync, topic solve activity updates, notes, and revisions |
| `/api/progress` | `routes/progress.js` | Authenticated global/per-topic progress summary & deterministic Resume Learning recommendation |
| `/api/topics` | `routes/topics.js` | Public active topic catalog ordered by display index with problem counts and first problem IDs |
| `/api/visualizers` | `routes/visualizers.js` | 3-pillar visualizer catalog, categories, stats, and sandboxed HTML streaming |
| `/api/admin` | `routes/admin.js` | Privileged CRUD, leaderboard settings, verification controls, R2 uploads, and audit logs |

### 2.3 Data & Storage Tier

- **MongoDB Atlas**: Primary data store across 16 Mongoose collections covering users, curriculum content, verification evidence, per-topic learning activity, operational settings, TTL rate-limit buckets, and retry queues.
- **In-Memory Caching**:
  - `utils/problemCache.js` caches non-deleted catalog queries.
  - `utils/leaderboardCache.js` caches computed rankings using admin-configurable TTL duration (`Settings`).
- **Cloudflare R2**: Zero-egress S3-compatible storage holding standalone interactive HTML visualizer bundles (`R2_BUCKET_NAME`) and `256×256` WebP user profile pictures (`R2_AVATARS_BUCKET_NAME` served via `R2_PUBLIC_URL` CDN).

---

## 3. Core Architectural Patterns

### 3.1 Explicit Cache Invalidation

High-traffic read endpoints (`/api/problems/all`, `/api/auth/leaderboard`) serve cached payloads from memory. Any mutation immediately purges stale caches:

- Admin problem create, update, reorder, delete, or restore calls `clearProblemsCache()`.
- User signups, problem verifications, avatar updates, account disconnections, and admin leaderboard updates call `clearLeaderboardCache()`.

### 3.2 Soft Deletion Lifecycle

Curriculum entities (`Problem`, `Topic`, `Visualizer`) use non-destructive soft deletes (`isDeleted: true`, `deletedAt: Date`). Public queries automatically exclude soft-deleted documents, while the Admin Control Center can filter deleted items and restore them without losing references or audit history.

### 3.3 Canonical Slug Normalization

Both `client/src/utils/topics.ts` and `server/utils/topics.js` expose `getCanonicalTopicSlug()` to map singular/plural aliases consistently (for example, normalizing `basic` and `basics` to the same canonical slug across URL routes and database filters).

### 3.4 Verified-Only Leaderboard Eligibility & Progressive Level

Competitive rankings intentionally decouple **personal learning progress** from **leaderboard credit**:

```mermaid
flowchart LR
    Action["User Completes Problem"] --> Check{"LeetCode, GFG, or Codeforces?"}
    Check -->|"No (Other Judge)"| Manual["POST /api/problems/sync -> SELF_REPORTED"]
    Check -->|"Yes"| Verify["POST /api/problems/:id/verify"]
    Verify --> Eligible{"Solved <= 24h & Ownership Verified?"}
    Eligible -->|"Yes"| Verified["UserProblemProgress = VERIFIED + Evidence"]
    Eligible -->|"No"| Keep["Personal State Unchanged (Returns Error Code)"]
    Manual --> Personal["Updates Personal Progress Only"]
    Verified --> Board["Counts Toward Verified Leaderboard Score"]
```

- Manually toggling non-verified problems updates personal `User.solvedProblems`, `User.solvedHistory` (heatmap), and daily streak calculations without inflating leaderboard solved counts or rank.
- Verified completions update `UserProblemProgress`, persist/merge into `User.solvedHistory`, and contribute to both verified leaderboard rankings and unified manual+verified streaks/heatmaps.
- Attempting to tick unverified LeetCode, GeeksforGeeks, or Codeforces problems on `POST /api/problems/sync` is blocked with `403 VERIFICATION_REQUIRED`.
- Unticking a verified problem resets `leaderboardEligible` and records submission IDs in `resetSubmissionIds` so re-ticking requires a fresh solve within the configured acceptance window.
- User level progression is calculated deterministically from verified solved counts:

$$
\text{Level} = \lfloor\sqrt{\text{totalSolved} \times 0.45}\rfloor + 1
$$

> [!IMPORTANT]
> The backend (`leaderboardService.js` and `ExternalVerificationService.js`) is the sole authority for verification state, eligibility, and ranking calculations. Client UI badges are strictly derived from server payloads.
