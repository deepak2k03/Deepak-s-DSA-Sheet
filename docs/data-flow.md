# Data Flow & Sequence Diagrams

> **Related Docs:** [Architecture](./architecture.md) · [Authentication](./authentication.md) · [API Reference](./api-reference.md) · [Database Schema](./database-schema.md) · [Integrations](./integrations.md)

This document traces the key runtime workflows across the **DSA Sheet** client, Express API, MongoDB database, Cloudflare R2 storage, and third-party providers.

---

## 1. User Authentication Flow

Both local credentials and Google Identity OAuth 2.0 converge on the same signed JWT session (`{ userId, tokenVersion }`) persisted in `localStorage` and synchronized across tabs and headers via `AUTH_STATE_EVENT` in [`client/src/utils/auth.ts`](../client/src/utils/auth.ts).

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Client as React Client
    participant API as Express API
    participant Google as Google Identity Services
    participant DB as MongoDB Atlas

    alt Local Credentials
        User->>Client: Submits email and password
        Client->>API: POST /api/auth/login (email, password)
        API->>DB: Lookup User by email
        DB-->>API: User document with bcrypt password hash
        API->>API: Verify password (bcrypt.compare)
        alt Invalid Credentials
            API->>DB: Increment failedLoginAttempts (lock 15m at 5)
            API-->>Client: 400 Invalid Credentials or 429 Account Locked
        else Valid Credentials
            API->>DB: Reset failedLoginAttempts = 0, lockUntil = null
            API->>API: Sign JWT (userId, tokenVersion, 7d)
            API-->>Client: 200 OK (token, sanitized user)
        end
    else Google OAuth 2.0
        User->>Client: Clicks Sign in with Google
        Client->>Google: Request ID token via @react-oauth/google
        Google-->>Client: Signed Google ID token
        Client->>API: POST /api/auth/google (token)
        API->>Google: Verify token signature with GOOGLE_CLIENT_ID
        Google-->>API: Payload (sub, email, name, picture)
        API->>DB: Find user by email or create with unique handle
        DB-->>API: User document (preserving custom profilePicture)
        API->>API: Sign JWT (userId, tokenVersion, 7d)
        API-->>Client: 200 OK (token, sanitized user)
    end

    Client->>Client: setAuthSession() -> save token/user and emit AUTH_STATE_EVENT
```

---

## 2. Personal Progress vs. Single-Problem Verification Flow

To protect competitive rankings from unverified checkboxes, progress tracking distinguishes manually reported completions (`SELF_REPORTED`) from externally verified submissions (`VERIFIED`).

| Judge Type | Action | Backend Behavior | Leaderboard Credit |
| :--- | :--- | :--- | :--- |
| **Other platforms** (CodeStudio, InterviewBit, etc.) | Checkbox click | `POST /api/problems/sync` toggles `SELF_REPORTED` progress | No |
| **LeetCode / GeeksforGeeks / Codeforces** | Checkbox verify | `POST /api/problems/:problemId/verify` queries live judge API (`<= 24h`) | Yes (once ownership verified) |
| **Any completed problem** | Untick completed item | Clears `leaderboardEligible` and stores prior IDs in `resetSubmissionIds` | Removed until re-solved |

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Client as TopicPage
    participant API as Problems Router
    participant Svc as ExternalVerificationService
    participant Judge as LeetCode / GFG / Codeforces API
    participant DB as MongoDB Atlas
    participant Cache as Leaderboard Cache

    alt Manual Toggle (Non-LC/GFG/CF or Untick)
        User->>Client: Clicks problem completion checkbox
        Client->>API: POST /api/problems/sync (problemId)
        API->>DB: Check problem reference & UserProblemProgress
        alt Unverified LC / GFG / CF problem
            API-->>Client: 403 VERIFICATION_REQUIRED
        else Allowed toggle or untick
            API->>DB: Update User.solvedProblems & UserProblemProgress
            API->>Cache: clearLeaderboardCache()
            API-->>Client: 200 OK (updated solvedProblems IDs)
        end
    else Single-Problem External Verification
        User->>Client: Clicks Verify button on problem row
        Client->>API: POST /api/problems/:problemId/verify
        API->>Svc: verifySingleProblem(userId, problemId)
        Svc->>DB: Check active VERIFIED CodingPlatformConnection & cooldown
        Svc->>Judge: Fetch recent accepted submissions (feature-flagged)
        Judge-->>Svc: Normalized accepted submission records
        Svc->>Svc: Filter for exact problem slug, not in resetSubmissionIds, age <= 24h
        alt Qualifying Submission Found
            Svc->>DB: Upsert ProblemVerificationEvidence & UserProblemProgress (VERIFIED)
            Svc->>DB: Add problemId to User.solvedProblems & solvedHistory
            Svc->>Cache: clearLeaderboardCache()
            API-->>Client: 200 OK (verified: true)
        else Missing / Expired (> 24h) / Provider Unavailable
            Svc->>DB: Record PlatformSyncLog failure/status (keep prior progress intact)
            API-->>Client: Non-verified response with specific errorCode
        end
    end
```

---

## 3. Coding Account Linking & Ownership Challenge Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as CodingProfilesCard
    participant API as Coding Profiles Router
    participant Svc as ExternalVerificationService
    participant Judge as Judge Profile / Bio API
    participant DB as MongoDB Atlas

    User->>UI: Enters handle and clicks Connect
    UI->>API: POST /api/coding-profiles/connect (platform, username)
    API->>DB: Ensure handle not actively VERIFIED on another account
    API->>DB: Create/update CodingPlatformConnection (UNVERIFIED)
    User->>UI: Clicks Verify Ownership
    UI->>API: POST /api/coding-profiles/verify-ownership/start (platform, username)
    API->>DB: Store SHA-256 hash of random CQ-VERIFY-XXXXXX token (15m TTL)
    API-->>UI: Return challenge token and bio placement instructions
    User->>UI: Adds token to public profile field and clicks Check Bio
    UI->>API: POST /api/coding-profiles/verify-ownership (platform)
    API->>Svc: confirmOwnershipChallenge()
    alt Provider Verification Flag Enabled
        Svc->>Judge: Fetch public bio/name fields
        Judge-->>Svc: Profile metadata
        Svc->>DB: Token matches -> mark VERIFIED; mismatch -> return retry prompt
    else Provider Disabled or Temporarily Blocked
        Svc->>DB: Transition connection & challenge to MANUAL_REVIEW for admin
    end
```

---

## 4. Profile Picture Upload, Optimization & Cleanup Flow

Avatars are cropped client-side, re-validated and re-encoded server-side with `sharp`, stored in Cloudflare R2 under versioned UUID keys, and swapped atomically in MongoDB.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant CropUI as ProfilePictureCropModal
    participant API as Users Router (/api/users)
    participant Sharp as ProfilePictureProcessor
    participant R2 as Cloudflare R2 Bucket
    participant DB as MongoDB Atlas

    User->>CropUI: Selects image, crops 1:1, clicks Save
    CropUI->>CropUI: Canvas exports 256x256 compressed WebP blob
    CropUI->>API: PUT /api/users/me/profile-picture (multipart image <= 5 MB)
    API->>API: auth middleware + profilePictureRateLimiter (Mongo TTL)
    API->>Sharp: Verify magic bytes, reject GIF/SVG/animated WebP & pixel bombs
    Sharp-->>API: Sanitized EXIF-free 256x256 WebP buffer (<= 60 KB)
    API->>R2: PutObject profile-pictures/{userId}/{uuid}.webp (immutable CDN cache)
    API->>DB: findOneAndUpdate User.profilePicture atomically (returns prev doc)
    alt DB Write Fails
        API->>R2: Delete newly uploaded object (prevent orphans)
        API-->>CropUI: 500 error (existing avatar preserved)
    else DB Write Succeeds
        API->>R2: Delete old custom profilePicture.key (or enqueue PendingR2Deletion)
        API->>API: clearLeaderboardCache()
        API-->>CropUI: 200 OK (profilePicture.url)
        CropUI->>CropUI: updateStoredUser() emits AUTH_STATE_EVENT across all avatars
    end
```

---

## 5. Admin Mutation & Cache Invalidation Flow

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant AdminUI as Admin Control Center
    participant API as Admin Router
    participant DB as MongoDB Atlas
    participant Cache as Problem Cache
    participant Audit as AuditLog Service

    Admin->>AdminUI: Edits problem metadata or toggles soft delete
    AdminUI->>API: PUT /api/admin/problems/:problemId (auth + adminOnly)
    API->>API: Verify JWT + confirm user.role === 'admin'
    API->>DB: Load original snapshot & update Problem document
    DB-->>API: Updated Problem record
    API->>Cache: clearProblemsCache()
    API->>Audit: writeAuditLog() -> insert before/after diff into AuditLog
    API-->>AdminUI: 200 OK (serialized problem)
    AdminUI->>AdminUI: Refresh list and display toast feedback
```

---

## 6. Sandboxed Visualizer Streaming Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frame as VisualizerFrame
    participant API as Visualizers Router
    participant DB as MongoDB Atlas
    participant R2 as Cloudflare R2 Bucket

    User->>Frame: Opens /visualizers/:slug
    Frame->>API: GET /api/visualizers/:slug
    API->>DB: Lookup Visualizer metadata (or dynamic problem-{id} fallback)
    API-->>Frame: Visualizer metadata + renderUrl (/api/visualizers/render/:slug)
    Frame->>API: Embeds iframe pointing to renderUrl (with short-lived ?previewToken=... if admin draft)
    alt status === 'unavailable' and caller is not admin
        API-->>Frame: 403 HTML Access Denied notice
    else Authorized or Published (status === 'available')
        API->>R2: GetObject by r2Key (or read local fallback file)
        R2-->>API: Raw standalone HTML stream
        API-->>Frame: 200 OK with restrictive CSP headers (unsafe-inline scripts only)
        Frame->>Frame: Auto-scales viewport cleanly inside sandboxed iframe
    end
```

---

## 7. Resume Learning Activity & Topic Selection Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant TopicsUI as Topics Page
    participant API as Progress & Problem Routers
    participant ActivitySvc as topicActivityService
    participant ResumeSvc as resumeLearningService
    participant DB as MongoDB Atlas

    User->>TopicsUI: Opens /topics (authenticated)
    TopicsUI->>API: GET /api/progress/resume (JWT auth)
    API->>ResumeSvc: getUserResumeSummary(req.userId)
    ResumeSvc->>DB: Batch load Topics, Problems, User, Progress, Evidence & UserTopicActivity
    ResumeSvc-->>TopicsUI: overallProgress + recommendedTopic + recentTopics (max 5)
    User->>TopicsUI: Clicks Resume learning or selects dropdown topic
    TopicsUI->>TopicsUI: Navigates to /topic/:slug?resumeProblem={nextProblemId} and highlights row
    Note over User,ActivitySvc: Viewing or clicking never updates Last active
    User->>API: Solves problem via POST /api/problems/sync or /verify
    API->>ActivitySvc: recordTopicSolveActivity() monotonically (ignores older delayed events)
    ActivitySvc->>DB: Upsert UserTopicActivity when new solve timestamp exceeds stored lastSolvedAt
```
