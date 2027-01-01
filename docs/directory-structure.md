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
│   │   ├── assets/
│   │   │   └── logo.png                      # Vite-bundled brand logo (hashed into /assets/)
│   │   ├── components/                       # Shared UI components
│   │   │   ├── AdminRoute.tsx                # Role-gated /admin route wrapper
│   │   │   ├── AnimatedBackground.tsx        # Subtle dot-matrix theme background
│   │   │   ├── BrandLogo.tsx                 # Resilient bundled/public/SVG brand logo mark
│   │   │   ├── CodeBlock.tsx                 # Syntax-highlighted multi-language viewer
│   │   │   ├── CodingProfilesCard.tsx        # Linked handles + bio ownership verification UI
│   │   │   ├── CustomSelect.tsx              # Searchable themed dropdown control
│   │   │   ├── DSAConquestAnimation.tsx      # Interactive SVG topic roadmap diagram
│   │   │   ├── ErrorBoundary.tsx             # React error boundary fallback
│   │   │   ├── Footer.tsx                    # Site footer and social links
│   │   │   ├── Header.tsx                    # Sticky responsive navigation and user menu
│   │   │   ├── home/
│   │   │   │   └── FeatureShowcase/          # Interactive 3-card showcase (Roadmap, Activity heatmap, Nearby leaderboard)
│   │   │   ├── HomePage.tsx                  # Landing page hero, capability chips, live stats & FeatureShowcase
│   │   │   ├── profile/                      # 4-tab Profile workspace (header, tabs, drawers & tab modules)
│   │   │   │   ├── coding-profiles/          # CodingProfilesTab, Connect/Verify/Selector/Policy/Disconnect modals & menu
│   │   │   │   ├── overview/                 # OverviewTab, SheetProgressPanel, ActivityPanel/Heatmap/Drawer & RecentlySolved
│   │   │   │   ├── shared/                   # PlatformLogo, DifficultyIndicator, ProfilePagination, skeletons & empty states
│   │   │   │   ├── solved/                   # SolvedProblemsTab, SolvedProblemsToolbar & SolvedProblemsTable
│   │   │   │   ├── submissions/              # SubmissionsTab, SubmissionFilters, SubmissionsTable & Details drawer
│   │   │   │   ├── EditProfileDrawer.tsx     # Right-side drawer for username edit, avatar & private email view
│   │   │   │   ├── ProfileHeader.tsx         # Borderless profile hero (avatar camera action, role badge, join date)
│   │   │   │   └── ProfileTabs.tsx           # Keyboard-accessible 4-tab bar with dynamic count pills & underline
│   │   │   ├── ProfilePictureCropModal.tsx   # react-easy-crop 1:1 circular avatar cropper
│   │   │   ├── RecentSubmissionsModal.tsx    # Portal modal displaying 10-per-page paginated submissions
│   │   │   ├── RecentSubmissionsView.tsx     # Shared paginated submission list & controls
│   │   │   ├── support/                      # Support Creator components (SupportImpactCard, SupportChibiAvatar, PaymentCard)
│   │   │   ├── ThemeToggle.tsx               # Light/dark theme switcher
│   │   │   ├── topic-detail/                 # Redesigned Topic Detail header, toolbar, table, status badges & drawer
│   │   │   │   ├── CompletionLegend.tsx
│   │   │   │   ├── PlatformIndicator.tsx
│   │   │   │   ├── ProblemEmptyState.tsx
│   │   │   │   ├── ProblemMobileCard.tsx
│   │   │   │   ├── ProblemNotesDrawer.tsx
│   │   │   │   ├── ProblemStatus.tsx
│   │   │   │   ├── ProblemTable.tsx
│   │   │   │   ├── ProblemTableSkeleton.tsx
│   │   │   │   ├── ProblemToolbar.tsx
│   │   │   │   └── TopicDetailHeader.tsx
│   │   │   ├── topics/                       # Redesigned Topics header, ring, Resume Learning dropdown, cards & icons
│   │   │   │   ├── OverallProgressRing.tsx
│   │   │   │   ├── ResumeLearningDropdown.tsx
│   │   │   │   ├── ResumeLearningSplitButton.tsx
│   │   │   │   ├── TopicCard.tsx
│   │   │   │   ├── TopicIcon.tsx
│   │   │   │   ├── TopicsEmptyState.tsx
│   │   │   │   ├── TopicsGrid.tsx
│   │   │   │   ├── TopicsHeader.tsx
│   │   │   │   ├── TopicsSkeleton.tsx
│   │   │   │   └── TopicsToolbar.tsx
│   │   │   ├── UserAvatar.tsx                # Priority-based avatar with initials fallback
│   │   │   ├── UserSolvedProblemsModal.tsx   # Learner topic-wise solved & recent submissions modal
│   │   │   ├── VisualizerFrame.tsx           # Sandboxed iframe viewer with fullscreen controls
│   │   │   └── visualizers/                  # Visualizer library UI & animated SVG preview engine
│   │   │       ├── previews/                 # 9 interactive algorithm SVG previews + DefaultPreview
│   │   │       ├── primitives/               # PreviewBackground, ArrayCell, Bar, GraphNode, GraphEdge, Pointer, CurvedArrow
│   │   │       ├── registry/                 # previewKey.ts slug aliases & previewRegistry.ts mapping
│   │   │       ├── AlgorithmPreview.tsx      # Registry resolver + fallback preview container
│   │   │       ├── VisualizerCard.tsx        # Hover/focus/viewport-gated card & list row
│   │   │       ├── VisualizerGrid.tsx        # Responsive 3-column catalog grid
│   │   │       ├── VisualizerList.tsx        # Compact single-column list layout
│   │   │       ├── VisualizerSidebar.tsx     # Persistent library/category rail & mobile drawer
│   │   │       └── VisualizerToolbar.tsx     # Dynamic header count, search input, difficulty & view toggle
│   │   ├── contexts/
│   │   │   ├── ThemeContext.tsx              # Theme persistence and .dark class toggle
│   │   │   └── ToastContext.tsx              # Global accessible toast queue
│   │   ├── data/
│   │   │   ├── topics.tsx                    # Default curriculum topics, pillars, Lucide icon map
│   │   │   └── visualizers.ts                # Static catalog fallback and category constants
│   │   ├── hooks/
│   │   │   ├── useFeaturePreviewData.ts      # Viewport-gated guest/auth state & preview fetcher for FeatureShowcase
│   │   │   ├── usePreviewAnimation.ts        # Hover-intent timer, step sequencer & reset controller
│   │   │   ├── useProfileTabs.ts             # URL query-synced (?tab=) navigation across the 4 profile tabs
│   │   │   └── useReducedMotion.ts           # Tracks prefers-reduced-motion media query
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
│   │   │   ├── ProfilePage.tsx               # 4-tab private/public profile workspace (Overview, Solved, Profiles, Submissions)
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── ResetPasswordPage.tsx
│   │   │   ├── SolutionPage.tsx              # Approaches, complexities, embedded media/code
│   │   │   ├── SupportCreatorPage.tsx        # Direct UPI QR & copyable support page
│   │   │   ├── TopicPage.tsx                 # Unified topic header, 7-mode filter toolbar, problem table, notes drawer & verification
│   │   │   ├── Topics.tsx                    # Searchable topic catalog with batch lazy loading
│   │   │   ├── VisualizerDetailPage.tsx      # Side-by-side visualizer studio & metadata panel
│   │   │   └── VisualizersPage.tsx           # 3-pillar visualizer browser & URL-synced filters
│   │   ├── utils/                            # Pure helpers and API clients (see Section 2)
│   │   ├── App.tsx                           # Router root and 404 fallback
│   │   ├── config.ts                         # Backend API base URL resolver
│   │   ├── index.css                         # CSS custom properties, utility classes, keyframes
│   │   └── main.tsx                          # React 18 root bootstrap
│   ├── tests/                                # 14 client unit test suites (node --test)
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
│   ├── models/                               # 16 Mongoose models (see database-schema.md)
│   ├── routes/
│   │   ├── admin.js                          # Privileged /api/admin endpoints
│   │   ├── auth.js                           # /api/auth endpoints + leaderboard + stats
│   │   ├── codingProfiles.js                 # /api/coding-profiles account linking & bio challenges
│   │   ├── problems.js                       # /api/problems endpoints & verification trigger
│   │   ├── progress.js                       # /api/progress/resume personalized activity & next-problem API
│   │   ├── topics.js                         # /api/topics active catalog & firstProblemId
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
│   │   ├── profilePictureStorage.js          # R2 avatar CRUD & PendingR2Deletion retry worker
│   │   ├── resumeLearningService.js          # Deterministic Resume Learning priority & next-problem engine
│   │   └── topicActivityService.js           # Monotonic UserTopicActivity persistence & unmark recomputation
│   ├── tests/                                # 21 server test suites (node --test)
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
| **Client** | `activityCalendarUtils.ts` | Monday-first monthly calendar grid, daily verified/manual problem attribution & global streak logic |
| **Client** | `adminOverview.ts` | Chart nice-tick scaling, SVG sparkline geometry, and date/time formatting for the Admin Overview dashboard |
| **Client** | `auth.ts` | `localStorage` JWT/user session helpers and `AUTH_STATE_EVENT` broadcaster |
| **Client** | `avatar.ts` | Avatar URL priority resolution and deterministic fallback color palette |
| **Client** | `codingProfilesApi.ts` | Client wrappers for `/api/coding-profiles` and `/api/problems/:id/verify` |
| **Client** | `getNearbyLeaderboardEntries.ts`, `getRecentActivityCells.ts`, `getRoadmapPreviewTopics.ts`, `guestPreviewData.ts` | Pure showcase normalization helpers and isolated guest preview datasets for the Homepage Feature Showcase |
| **Client** | `heatmap.ts` | Month-by-month 12-month calendar matrix & streak calculations |
| **Client** | `imageCrop.ts` | Pre-upload file validation (`<= 5 MB`, magic bytes) and Canvas WebP compression |
| **Client** | `platformProfiles.ts` | Metadata, handle normalization, and platform name resolution across 10+ sites |
| **Client** | `problemStatus.ts` | Pure completion status UI adapter distinguishing manual, verify, verifying, verified & unknown states |
| **Client** | `profileDateFormatting.ts` | Join date, solved date, tooltip timestamps, and backend expiry countdown formatters |
| **Client** | `profileDisplayStatus.ts` | Authoritative coding profile presentation mapper distinguishing `Not linked`, `Linked`, `Pending`, and `Verified` |
| **Client** | `profilePictureApi.ts` | Multipart avatar upload (`PUT`) and delete (`DELETE`) wrappers |
| **Client** | `progressApi.ts` | Authenticated client wrapper for `GET /api/progress/resume` |
| **Client** | `solvedProblemsUtils.ts` | Unique sheet progress math, verified vs manual totals, multi-filter & deterministic sort helpers |
| **Client** | `submissionHistory.ts` / `submissionHistoryApi.ts` | Relative/exact timestamps, date range bounds, compact page tokens, and filtered submission API client |
| **Client** | `supportConfig.ts` | Creator identity, static UPI ID/QR config, impact highlight metadata, and safe clipboard helper |
| **Client** | `topics.ts` / `topicApi.ts` / `topicDetailUtils.ts` / `topicMeta.ts` | Canonical topic slug normalization, catalog fetch, detail stats/next-unsolved/7-mode filters, progress rounding & short descriptions |
| **Client** | `username.ts` / `usernameApi.ts` | Handle validation (`3–24` chars) and live availability lookup |
| **Client** | `verification.ts` | UI state resolution (`NOT_SOLVED`, `SELF_REPORTED`, `VERIFIED`, `PENDING`, `UNAVAILABLE`) |
| **Client** | `visualizerApi.ts` | Visualizer fetch helpers and admin R2 upload/settings wrappers |
| **Client** | `visualizerDisplay.ts` | Complexity superscript formatting, concise summary descriptions, category & pillar normalization |
| **Server** | `audit.js` | Structured `AuditLog` writer for admin and security events |
| **Server** | `corsConfig.js` | Global and Stats-API-specific CORS origin policies |
| **Server** | `email.js` | Resend API client for password reset and verification emails |
| **Server** | `externalProblemMapper.js` | URL parsing/normalization for LeetCode, GFG, and Codeforces slugs |
| **Server** | `leaderboardCache.js` / `leaderboardService.js` | Ranked verified-solve aggregation, tie-breakers, streaks, and TTL cache |
| **Server** | `problemCache.js` | In-memory cache for active catalog reads |
| **Server** | `profilePictureRateLimiter.js` | MongoDB TTL-backed per-user/IP avatar upload rate limiter |
| **Server** | `rateLimiter.js` | Sliding-window in-memory global and auth rate limiters |
| **Server** | `submissionHistory.js` | Reverse-chronological submission enrichment, read-only filtering/sorting, and 10-per-page pagination builder |
| **Server** | `tokenSecurity.js` | `crypto.randomBytes(32)` generation and SHA-256 `hashToken()` |
| **Server** | `topics.js`, `username.js`, `userAccess.js`, `userStats.js` | Canonical topic normalization, handle generation, response sanitization, difficulty stats |
| **Server** | `verificationConfig.js`, `verificationTokens.js` | Provider feature flags (`LEETCODE`, `GFG`, `CODEFORCES`) and `CQ-VERIFY` token helpers |
| **Server** | `visualizerPresets.js` | Allowlist validation & normalization for optional Admin `previewPreset` card thumbnail overrides |
