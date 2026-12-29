# Database Schema

> **Related Docs:** [Architecture](./architecture.md) · [Data Flow](./data-flow.md) · [API Reference](./api-reference.md) · [Integrations](./integrations.md)

This document defines all **16 Mongoose models** (`server/models/`), covering field types, defaults, entity relationships, unique constraints, and indexes.

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o{ CodingPlatformConnection : "links"
    User ||--o{ CodingAccountVerificationChallenge : "requests"
    User ||--o{ ProblemVerificationEvidence : "earns"
    User ||--o{ UserProblemProgress : "tracks"
    User ||--o{ UserTopicActivity : "records"
    User ||--o{ PlatformSyncLog : "generates"
    User ||--o{ AuditLog : "performs"
    User ||--o{ PendingR2Deletion : "queues"

    Topic ||--o{ Problem : "groups via slug"
    Problem ||--o{ POTD : "scheduled as"
    Problem ||--o{ ProblemVerificationEvidence : "verified against"
    Problem ||--o{ UserProblemProgress : "tracked in"
    Problem ||--o| Visualizer : "embeds"
    VisualizerCategory ||--o{ Visualizer : "categorizes"

    CodingPlatformConnection ||--o{ CodingAccountVerificationChallenge : "verifies"
    CodingPlatformConnection ||--o{ ProblemVerificationEvidence : "proves"
    CodingPlatformConnection ||--o{ PlatformSyncLog : "logs"
```

---

## 2. Core Curriculum & User Models

### 2.1 User (`User.js`)

Stores registered accounts, handles, OAuth links, personal problem tracking, security lockouts, and profile pictures.

| Field | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `username` | String | Required, trimmed | Public user handle (`3–24` chars, `[a-zA-Z0-9_-]`) |
| `usernameLower` | String | Unique, sparse, lowercase | Normalized handle for case-insensitive lookup |
| `displayName` | String | `''` | Optional Google display name or legacy label |
| `avatarUrl` | String | `null` | Google OAuth avatar fallback URL (preserved when custom photo is removed) |
| `profilePicture` | Object | `{ url: null, key: null, updatedAt: null }` | Custom R2 avatar (`key` is stripped from public API responses) |
| `platformProfiles` | Object | All `''` | Handles for `leetcode`, `codestudio`, `geeksforgeeks`, `interviewbit`, `codechef`, `codeforces`, `hackerrank`, `hackerearth`, `atcoder`, `algomaster` |
| `email` | String | Required, unique, trimmed, lowercase | Registered email address |
| `password` | String | Required | Bcrypt password hash (10 salt rounds) |
| `authProvider` | String | `'local'` | `'local'` or `'google'` |
| `googleId` | String | Unique, sparse | Google OAuth subject ID (`sub`) |
| `solvedProblems` | `[String]` | `[]` | List of completed problem IDs (`String`) |
| `solvedHistory` | `[Object]` | `[]` | `[{ problemId, solvedAt }]` used for heatmap & streak computation |
| `revisionProblems` | `[String]` | `[]` | Bookmarked problem IDs for review |
| `problemNotes` | `[Object]` | `[]` | `[{ problemId, note, updatedAt }]` personal markdown notes |
| `role` | String | `'user'` | Enum: `'user'`, `'admin'` |
| `isActive` | Boolean | `true` | Account status (`false` blocks login and API access) |
| `emailVerified` | Boolean | `false` | Email ownership confirmation status |
| `emailVerificationToken` | String | `''` | SHA-256 hash of verification token (`emailVerificationExpires` = 30m) |
| `passwordResetToken` | String | `''` | SHA-256 hash of reset token (`passwordResetExpires` = 15m) |
| `failedLoginAttempts` | Number | `0` | Consecutive failed password logins (locks at 5) |
| `lockUntil` | Date | `null` | Brute-force lockout expiry timestamp (+15 minutes) |
| `tokenVersion` | Number | `0` | Incremented on password reset to revoke active JWTs |
| `tokensInvalidBefore` | Date | `null` | Cutoff timestamp invalidating older JWT `iat` values |
| `timestamps` | Auto | Mongoose | `createdAt` and `updatedAt` |

> [!NOTE]
> `User` defines a `pre('findOneAndDelete')` hook that automatically deletes the user's custom R2 avatar object (`profilePicture.key`) whenever an account is permanently removed.

---

### 2.2 Problem (`Problem.js`)

| Field | Type | Default / Enum | Description |
| :--- | :--- | :--- | :--- |
| `id` | Number | Required, unique | Canonical numeric problem identifier |
| `title` | String | Required | Display problem title |
| `link` | String | Required | Primary external judge URL |
| `difficulty` | String | `'Medium'` (`Easy \| Medium \| Hard`) | Difficulty classification |
| `topic` | String | `'arrays'` | Canonical curriculum topic slug |
| `tutorialLink` | String | Optional | External editorial/tutorial URL |
| `solutionLink` | String | Optional | Optional solution URL |
| `githubLink` | String | Optional | Optional repository code URL |
| `videoSolutionUrl` | String | Optional | Embedded YouTube solution URL |
| `visualizerSlug` | String | `''` | Linked `Visualizer.slug` |
| `hasVisualizer` | Boolean | `false` | Quick flag indicating an interactive animation exists |
| `approaches` | `[Object]` | `[]` | Array of `{ id, title, algorithm, timeComplexity, spaceComplexity, codeSnippets: [{ language, code }] }` |
| `externalReferences` | `[Object]` | `[]` | `{ platform: 'LEETCODE' \| 'GFG' \| 'CODEFORCES', slug, externalProblemId, sourceUrl, verifiedMapping }` |
| `order` | Number | `0` | Display sort index within topic |
| `isDeleted` | Boolean | `false` | Soft-delete flag |
| `deletedAt` | Date | `null` | Soft-deletion timestamp |

**Indexes:** `{ id: 1 }` (unique), `{ isDeleted: 1, order: 1, id: 1 }`, `{ topic: 1, isDeleted: 1, order: 1 }`, `{ 'externalReferences.platform': 1, 'externalReferences.slug': 1 }`.

---

### 2.3 Topic (`Topic.js`) & POTD (`POTD.js`)

- **`Topic` (`Topic.js`)**: Stores `name`, unique lowercase `slug`, `description`, `difficulty` (`Easy | Medium | Hard`), `iconKey` (`'book-open'`), `order`, `isActive`, `isDeleted`, `deletedAt`. Indexed on `{ isActive: 1, isDeleted: 1, order: 1 }`.
- **`POTD` (`POTD.js`)**: Stores unique `date` (`YYYY-MM-DD` UTC), `problem` (`ObjectId -> Problem`), plus optional admin overrides (`customDescription`, `customEstimatedTime`, `customFocusArea`).

---

### 2.4 Visualizer (`Visualizer.js`) & VisualizerCategory (`VisualizerCategory.js`)

| Model | Key Fields | Constraints / Indexes |
| :--- | :--- | :--- |
| **`Visualizer`** | `name`, `slug`, `category`, `previewPreset`, `difficulty`, `description`, `htmlPath`, `storageType` (`'r2' \| 'local'`), `r2Key`, `r2Bucket`, `contentUrl`, `originalFileName`, `fileSize`, `fileChecksum`, `status` (`'available' \| 'unavailable'`), `timeComplexity` (`{ best, average, worst }`), `spaceComplexity`, `type` (`'algorithm' \| 'data-structure' \| 'problem'`), `dataStructureType`, `operations`, `problemId`, `problemTitle`, `problemTopic`, `problemDifficulty`, `problemLink`, `tags`, `keyConcepts`, `order`, `isActive`, `isDeleted`, `deletedAt` | Unique `slug`; indexed on `type` and `problemId` |
| **`VisualizerCategory`** | `name`, `slug`, `description`, `order`, `isDefault` | Unique `name` and lowercase `slug` |

---

## 3. External Verification & Anti-Cheat Models

```mermaid
flowchart LR
    C["CodingPlatformConnection"] -->|"15m challenge"| CH["CodingAccountVerificationChallenge"]
    C -->|"verified proof"| E["ProblemVerificationEvidence"]
    E -->|"recomputes eligibility"| P["UserProblemProgress"]
    C -->|"records outcome"| L["PlatformSyncLog"]
```

| Model | Purpose | Key Fields & Uniqueness Constraints |
| :--- | :--- | :--- |
| **`CodingPlatformConnection`** | Tracks linked external accounts | `userId`, `platform` (`LEETCODE \| GFG \| CODEFORCES`), `username`, `usernameLower`, `ownershipStatus` (`UNVERIFIED \| PENDING \| VERIFIED \| MANUAL_REVIEW \| REVOKED`), `ownershipVerifiedAt`, `ownershipReviewedBy`, `lastSyncedAt`, `lastSyncStatus`, `lastSyncError`, `connectionStatus` (`ACTIVE \| DISCONNECTED \| SUSPENDED`), `disconnectedAt`. **Partial unique index** on `{ platform: 1, usernameLower: 1 }` where active & verified prevents two accounts sharing one coding profile. |
| **`CodingAccountVerificationChallenge`** | Short-lived bio ownership tokens | `userId`, `connectionId`, `platform`, `usernameLower`, `tokenHash` (SHA-256), `tokenHint`, `expiresAt`, `consumedAt`, `status` (`PENDING \| VERIFIED \| MANUAL_REVIEW \| EXPIRED \| CANCELLED`). Indexed on `tokenHash` and `{ userId, platform, status, expiresAt }`. |
| **`ProblemVerificationEvidence`** | Platform-specific proof of accepted solve | `userId`, `problemId`, `platform`, `platformUsername`, `connectionId`, `externalProblemId`, `externalProblemSlug`, `externalSubmissionId`, `externalSolvedAt`, `verifiedAt`, `eligibilityStatus` (`ELIGIBLE \| SUSPENDED_DISCONNECTED \| REVOKED`), `revokedAt`, `revokedBy`, `revokedReason`. **Unique index** on `{ userId, problemId, platform, connectionId }`. |
| **`UserProblemProgress`** | Canonical single progress state per user/problem | `userId`, `problemId`, `personalCompletionStatus` (`NOT_SOLVED \| SELF_REPORTED \| VERIFIED`), `verificationStatus` (`UNVERIFIED \| VERIFIED \| PENDING \| FAILED \| RATE_LIMITED \| REVOKED`), `completedAt`, `verifiedAt`, `unverifiedAt`, `resetSubmissionIds`, `verifiedPlatforms`, `leaderboardEligible`, `lastVerificationError`. **Unique index** on `{ userId, problemId }`; leaderboard aggregation index on `{ leaderboardEligible, verificationStatus, userId, verifiedAt }`. |
| **`UserTopicActivity`** | Persistent per-user, per-topic last meaningful solve tracking for Resume Learning | `userId`, `topicId`, `topicSlug` (canonical), `lastSolvedProblemId`, `lastSolvedAt`, `source` (`'manual' \| 'verified'`). **Unique index** on `{ userId, topicSlug }`; activity sorting index on `{ userId, lastSolvedAt: -1 }`. |
| **`PlatformSyncLog`** | Verification telemetry & rate-limit audit | `userId`, `connectionId`, `platform`, `syncStatus` (`SUCCESS \| PARTIAL \| FAILED \| RATE_LIMITED \| UNAVAILABLE`), `fetchedCount`, `matchedCount`, `newlyVerifiedCount`, `alreadyVerifiedCount`, `errorCode`, `errorMessage`, `startedAt`, `completedAt`. |

> [!IMPORTANT]
> When a verified problem spans both LeetCode and GeeksforGeeks (e.g., solved on both), `ProblemVerificationEvidence` records both sources independently while `UserProblemProgress` guarantees the canonical problem (`{ userId, problemId }`) earns **exactly 1** leaderboard point.

---

## 4. Operational, Audit & Infrastructure Models

| Model | Purpose | Key Fields & Indexes |
| :--- | :--- | :--- |
| **`AuditLog`** (`AuditLog.js`) | Security & admin change history | `actorId`, `actorEmail`, `action`, `entityType`, `entityId`, `metadata` (JSON diff), `ip`, `userAgent`. Indexed on `createdAt`, `{ action, createdAt }`, and `{ entityType, entityId, createdAt }`. |
| **`Settings`** (`Settings.js`) | Global runtime config store | Unique `key` + `value` (`Mixed`) storing leaderboard configuration, verification provider flags, and cooldown settings. |
| **`PendingR2Deletion`** (`PendingR2Deletion.js`) | Durable retry queue for failed R2 avatar deletes | `key`, `bucket`, `userId`, `reason`, `attempts`, `nextRetryAt`, `lastError`. Unique on `{ key, bucket }`; swept every 10 minutes by `startR2DeletionRetryWorker()`. |
| **`RateLimitBucket`** (`RateLimitBucket.js`) | Multi-instance rate-limit counters | Unique `key`, `count`, `expiresAt`. **TTL index** `{ expiresAt: 1 }` with `expireAfterSeconds: 0` automatically purges expired windows. |
