# Repository Directory Structure

> **Related Docs:** [Architecture](./architecture.md) · [Modules](./modules.md) · [API Reference](./api-reference.md) · [Build & Deployment](./build-and-deployment.md)

This document maps the layout of all directories, configuration files, source modules, and test suites across the **DSA Sheet** monorepo.

---

## 1. Repository Tree

```text
DSA Sheet/
├── .agents/                                  # Modular AI agent rules and runbooks
│   ├── rules/                                # Scoped conventions (API, DB, UI/UX, Security, etc.)
│   │   ├── api-design.md                     # REST API envelopes, status codes, query contracts
│   │   ├── backend.md                        # Node.js/Express layering and caching rules
│   │   ├── code-quality.md                   # Modularity, typing, and review standards
│   │   ├── database.md                       # Mongoose modeling, indexes, soft deletes
│   │   ├── documentation.md                  # Code-to-docs synchronization matrix
│   │   ├── frontend.md                       # React 18, TypeScript, Vite state rules
│   │   ├── performance.md                    # Caching, memoization, bundle optimization
│   │   ├── security.md                       # Auth, RBAC, hashing, rate-limit requirements
│   │   ├── testing.md                        # Node native test runner conventions
│   │   └── ui-ux.md                          # CSS design tokens, theme rules, modals
│   └── skills/                               # Reusable step-by-step engineering workflows
│       ├── code-review/SKILL.md
│       ├── debugging/SKILL.md
│       ├── documentation-update/SKILL.md
│       ├── feature-development/SKILL.md
│       ├── refactoring/SKILL.md
│       └── testing/SKILL.md
│
├── client/                                   # Frontend SPA (React 18, Vite 5, TypeScript)
│   ├── public/                               # Static assets & fallback HTML visualizers
│   │   └── visualizers/                      # Local interactive HTML algorithm bundles
│   ├── src/
│   │   ├── components/                       # Shared UI components
│   │   │   ├── AdminRoute.tsx                # Role-gated /admin route wrapper
│   │   │   ├── AnimatedBackground.tsx        # Subtle dot-matrix theme background
│   │   │   ├── CodeBlock.tsx                 # Syntax-highlighted multi-language viewer
│   │   │   ├── CodingProfilesCard.tsx        # Linked handles + bio ownership verification UI
│   │   │   ├── CustomSelect.tsx              # Searchable themed dropdown control
│   │   │   ├── DSAConquestAnimation.tsx      # Interactive SVG topic roadmap diagram
│   │   │   ├── ErrorBoundary.tsx             # React error boundary fallback
│   │   │   ├── Footer.tsx                    # Site footer and social links
│   │   │   ├── Header.tsx                    # Sticky responsive navigation and user menu
│   │   │   ├── HomePage.tsx                  # Landing page hero, capability chips, live stats
│   │   │   ├── ProfilePictureCropModal.tsx   # react-easy-crop 1:1 circular avatar cropper
│   │   │   ├── RecentSubmissionsModal.tsx    # Portal modal displaying 10-per-page paginated submissions
│   │   │   ├── RecentSubmissionsView.tsx     # Shared paginated submission list & controls
│   │   │   ├── ThemeToggle.tsx               # Light/dark theme switcher
│   │   │   ├── UserAvatar.tsx                # Priority-based avatar with initials fallback
│   │   │   ├── UserSolvedProblemsModal.tsx   # Learner topic-wise solved & recent submissions modal
│   │   │   └── VisualizerFrame.tsx           # Sandboxed iframe viewer with fullscreen controls
│   │   ├── contexts/
│   │   │   ├── ThemeContext.tsx              # Theme persistence and .dark class toggle
│   │   │   └── ToastContext.tsx              # Global accessible toast queue
│   │   ├── data/
│   │   │   ├── topics.tsx                    # Default curriculum topics, pillars, Lucide icon map
│   │   │   └── visualizers.ts                # Static catalog fallback and category constants
│   │   ├── pages/
│   │   │   ├── admin/                        # Admin Control Center feature tabs & modals
│   │   │   │   ├── modals/
│   │   │   │   │   ├── CategoryManagerModal.tsx
│   │   │   │   │   ├── ProblemSolutionModal.tsx
│   │   │   │   │   ├── VisualizerCodeModal.tsx
│   │   │   │   │   ├── VisualizerPreviewModal.tsx
│   │   │   │   │   ├── VisualizerReplaceModal.tsx
│   │   │   │   │   └── VisualizerSettingsModal.tsx
│   │   │   │   ├── AdminAuditTab.tsx
│   │   │   │   ├── AdminLeaderboardTab.tsx
│   │   │   │   ├── AdminOverviewTab.tsx
│   │   │   │   ├── AdminPOTDTab.tsx
│   │   │   │   ├── AdminProblemsTab.tsx
│   │   │   │   ├── AdminTopicsTab.tsx
│   │   │   │   ├── AdminUIPrimitives.tsx
│   │   │   │   ├── AdminUsersTab.tsx
│   │   │   │   ├── AdminVerificationTab.tsx
│   │   │   │   └── AdminVisualizersTab.tsx
│   │   │   ├── AdminPage.tsx                 # Parent admin layout & tab state controller
│   │   │   ├── ForgotPasswordPage.tsx
│   │   │   ├── LeaderboardPage.tsx           # Podium cards, rankings table, search & filters
│   │   │   ├── LoginPage.tsx
│   │   │   ├── POTDPage.tsx                  # Daily challenge & UTC countdown
│   │   │   ├── ProfilePage.tsx               # Private/public profile, heatmap, problem explorer
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── ResetPasswordPage.tsx
│   │   │   ├── SolutionPage.tsx              # Approaches, complexities, embedded media/code
│   │   │   ├── SupportCreatorPage.tsx        # Direct UPI QR & copyable support page
│   │   │   ├── TopicPage.tsx                 # Topic problem table, notes, revisions, verification
│   │   │   ├── Topics.tsx                    # Searchable topic catalog with batch lazy loading
│   │   │   ├── VisualizerDetailPage.tsx      # Side-by-side visualizer studio & metadata panel
│   │   │   └── VisualizersPage.tsx           # 3-pillar visualizer browser & URL-synced filters
│   │   ├── utils/                            # Pure helpers and API clients (see Section 2)
│   │   ├── App.tsx                           # Router root and 404 fallback
│   │   ├── config.ts                         # Backend API base URL resolver
│   │   ├── index.css                         # CSS custom properties, utility classes, keyframes
│   │   └── main.tsx                          # React 18 root bootstrap
│   ├── tests/                                # Client unit test suites (node --test)
│   ├── .env.example                          # Frontend env variable template
│   ├── AGENTS.md                             # Client-specific development rules
│   ├── package.json
│   ├── seed.js                               # Initial problem dataset utility
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vercel.json                           # SPA catch-all rewrite rules
│   └── vite.config.ts                        # Dev server & /api proxy config
│
├── docs/                                     # Developer & operations documentation
│   ├── api-reference.md
│   ├── architecture.md
│   ├── authentication.md
│   ├── build-and-deployment.md
│   ├── data-flow.md
│   ├── database-schema.md
│   ├── directory-structure.md                # This file
│   ├── integrations.md
│   ├── modules.md
│   └── profile-picture-r2-setup.md
│
├── server/                                   # Backend REST API (Node.js, Express 5, CommonJS)
│   ├── config/
│   │   ├── db.js                             # Mongoose MongoDB Atlas connector
│   │   └── r2.js                             # Cloudflare R2 S3 client & multi-bucket helpers
│   ├── data/
│   │   ├── defaultTopics.js
│   │   └── defaultVisualizers.js
│   ├── middleware/
│   │   ├── admin.js                          # adminOnly role verification
│   │   ├── auth.js                           # JWT decode, tokenVersion & lockout check
│   │   └── externalApiKey.js                 # x-api-key check for CareerQuant stats endpoint
│   ├── models/                               # 15 Mongoose models (see database-schema.md)
│   ├── routes/
│   │   ├── admin.js                          # Privileged /api/admin endpoints
│   │   ├── auth.js                           # /api/auth endpoints + leaderboard + stats
│   │   ├── codingProfiles.js                 # /api/coding-profiles account linking & bio challenges
│   │   ├── problems.js                       # /api/problems endpoints & verification trigger
│   │   ├── topics.js                         # /api/topics active catalog
│   │   ├── users.js                          # /api/users/me/profile-picture upload & delete
│   │   └── visualizers.js                    # /api/visualizers catalog & CSP iframe streaming
│   ├── scripts/
│   │   ├── migrateUsernames.js               # Backfill unique URL-safe usernames
│   │   ├── migrateUserProgress.js            # Classify legacy solves into UserProblemProgress
│   │   └── populateExternalReferences.js     # Extract canonical LC/GFG/CF problem slugs
│   ├── services/
│   │   ├── verification/
│   │   │   ├── ExternalVerificationService.js
│   │   │   └── adapters/
│   │   │       ├── BaseVerificationAdapter.js
│   │   │       ├── CodeforcesVerificationAdapter.js
│   │   │       ├── GFGVerificationAdapter.js
│   │   │       └── LeetCodeVerificationAdapter.js
│   │   ├── profilePictureProcessor.js        # Magic-byte validation & Sharp 256x256 WebP encoder
│   │   └── profilePictureStorage.js          # R2 avatar CRUD & PendingR2Deletion retry worker
│   ├── tests/                                # 18 server test suites (node --test)
│   ├── utils/                                # Caches, rate limiters, mappers, miscellanea
│   ├── .env.example                          # Complete server env variable template
│   ├── AGENTS.md                             # Server-specific development rules
│   ├── index.js                              # Express app bootstrap & middleware mount
│   └── package.json
│
├── AGENTS.md                                 # Top-level agent instructions & knowledge map
└── README.md                                 # Project overview & quickstart
```

---

## 2. Quick Reference — Utilities (`client/src/utils/` & `server/utils/`)

| Location | File | Purpose |
| :--- | :--- | :--- |
| **Client** | `auth.ts` | `localStorage` JWT/user session helpers and `AUTH_STATE_EVENT` broadcaster |
| **Client** | `avatar.ts` | Avatar URL priority resolution and deterministic fallback color palette |
| **Client** | `codingProfilesApi.ts` | Client wrappers for `/api/coding-profiles` and `/api/problems/:id/verify` |
| **Client** | `heatmap.ts` | Month-by-month 12-month calendar matrix & streak calculations |
| **Client** | `imageCrop.ts` | Pre-upload file validation (`<= 5 MB`, magic bytes) and Canvas WebP compression |
| **Client** | `platformProfiles.ts` | Metadata, handle normalization, and platform name resolution across 10+ sites |
| **Client** | `profilePictureApi.ts` | Multipart avatar upload (`PUT`) and delete (`DELETE`) wrappers |
| **Client** | `submissionHistory.ts` / `submissionHistoryApi.ts` | Relative/exact submission time formatting, compact page tokens, and paginated submission fetch client |
| **Client** | `topics.ts` / `topicApi.ts` | Canonical topic slug normalization and public catalog fetch |
| **Client** | `username.ts` / `usernameApi.ts` | Handle validation (`3–24` chars) and live availability lookup |
| **Client** | `verification.ts` | UI state resolution (`NOT_SOLVED`, `SELF_REPORTED`, `VERIFIED`, `PENDING`, `UNAVAILABLE`) |
| **Client** | `visualizerApi.ts` | Visualizer fetch helpers and admin R2 upload/settings wrappers |
| **Server** | `audit.js` | Structured `AuditLog` writer for admin and security events |
| **Server** | `corsConfig.js` | Global and Stats-API-specific CORS origin policies |
| **Server** | `email.js` | Resend API client for password reset and verification emails |
| **Server** | `externalProblemMapper.js` | URL parsing/normalization for LeetCode, GFG, and Codeforces slugs |
| **Server** | `leaderboardCache.js` / `leaderboardService.js` | Ranked verified-solve aggregation, tie-breakers, streaks, and TTL cache |
| **Server** | `problemCache.js` | In-memory cache for active catalog reads |
| **Server** | `profilePictureRateLimiter.js` | MongoDB TTL-backed per-user/IP avatar upload rate limiter |
| **Server** | `rateLimiter.js` | Sliding-window in-memory global and auth rate limiters |
| **Server** | `submissionHistory.js` | Reverse-chronological submission enrichment and 10-per-page pagination builder |
| **Server** | `tokenSecurity.js` | `crypto.randomBytes(32)` generation and SHA-256 `hashToken()` |
| **Server** | `topics.js`, `username.js`, `userAccess.js`, `userStats.js` | Canonical topic normalization, handle generation, response sanitization, difficulty stats |
| **Server** | `verificationConfig.js`, `verificationTokens.js` | Provider feature flags (`LEETCODE`, `GFG`, `CODEFORCES`) and `CQ-VERIFY` token helpers |
