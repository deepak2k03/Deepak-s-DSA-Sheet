# DSA Sheet

Full-stack Data Structures & Algorithms learning platform combining a curated problem catalog across 20+ curriculum tracks, interactive HTML5 algorithm visualizers, Problem of the Day streaks, Cloudflare R2 profile picture management, and an anti-cheat verified competitive leaderboard.

---

## Architecture Snapshot

```mermaid
graph LR
    Client["React 18 + Vite + TypeScript (client/)"] -->|"HTTPS / REST + JWT"| API["Express 5 API (server/)"]
    API --> Mongo["MongoDB Atlas (15 Collections)"]
    API --> R2["Cloudflare R2 (Visualizers & WebP Avatars)"]
    API --> Judges["LeetCode / GFG / Codeforces Verification"]
    API --> Services["Google OAuth 2.0 & Resend Email"]
```

| Layer | Technologies | Highlights |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 5, Tailwind CSS 3 | Light/dark CSS token theme, `react-easy-crop` WebP avatar pipeline, sandboxed visualizer frames, route-level splitting |
| **Backend** | Node.js 20+, Express 5 (CommonJS), Mongoose 9 | JWT + `tokenVersion` revocation, RBAC (`adminOnly`), sliding-window & Mongo TTL rate limiters, `sharp` image validation |
| **Verification** | Modular provider adapters | On-demand 24-hour submission verification (`CQ-VERIFY` bio ownership + single-problem checks) |
| **Storage** | MongoDB Atlas + Cloudflare R2 | Soft-delete recovery, in-memory problem/leaderboard caches, `PendingR2Deletion` cleanup worker |

---

## Quickstart

```bash
# 1. Install client & server dependencies
npm --prefix client install
npm --prefix server install

# 2. Copy environment templates and fill in your credentials
cp client/.env.example client/.env
cp server/.env.example server/.env

# 3. Start backend API (http://localhost:5000) and frontend SPA (http://localhost:5173)
npm --prefix server run dev
npm --prefix client run dev
```

### Verification Commands

```bash
npm --prefix server test                                    # 81 server tests (node --test)
npm --prefix client test                                    # 26 client tests (node --test)
npx --prefix client tsc -p client/tsconfig.json --noEmit    # Strict TypeScript check
npm --prefix client run build                               # Vite production build
```

---

## Documentation Index

| Document | Audience | Contents |
| :--- | :--- | :--- |
| [System Architecture](./docs/architecture.md) | Developers | Client/server boundaries, caching, soft deletion, verified-only ranking flow |
| [Directory Structure](./docs/directory-structure.md) | Contributors | Complete repository layout and module quick-reference |
| [Application Modules](./docs/modules.md) | Contributors | Frontend pages/components and backend routes/services breakdown |
| [Data Flow & Sequences](./docs/data-flow.md) | Architects | Sequence diagrams for auth, verification, R2 avatar swaps, and streaming |
| [API Reference](./docs/api-reference.md) | Frontend / API consumers | Complete REST endpoints, headers, status codes, and payload examples |
| [Database Schema](./docs/database-schema.md) | Backend developers | ER diagram and exact field/index specs for all 15 Mongoose models |
| [Authentication & RBAC](./docs/authentication.md) | Security / Backend | Password hashing, OAuth 2.0, JWT revocation, lockout, and role guards |
| [Third-Party Integrations](./docs/integrations.md) | DevOps / Backend | Cloudflare R2, Resend, Google OAuth, MongoDB, external verification, Stats API |
| [Build & Deployment Guide](./docs/build-and-deployment.md) | DevOps | Full env variable reference, migration scripts, Vercel & Render setup |
| [R2 Avatar Setup Guide](./docs/profile-picture-r2-setup.md) | DevOps | Step-by-step R2 bucket, scoped tokens, CDN domain, and cache lifecycle |
