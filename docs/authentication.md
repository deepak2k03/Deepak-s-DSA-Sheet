# Authentication & Authorization

> **Related Docs:** [Architecture](./architecture.md) · [Data Flow](./data-flow.md) · [API Reference](./api-reference.md) · [Database Schema](./database-schema.md)

This document describes the authentication flows, JWT session format, token revocation safeguards, brute-force lockouts, and Role-Based Access Control (RBAC) enforced across **DSA Sheet**.

---

## 1. Authentication Mechanisms

### 1.1 Local Email & Password

| Control | Implementation Detail | Source |
| :--- | :--- | :--- |
| **Registration** | Validates handle (`3–24` chars, `[a-zA-Z0-9_-]`), checks uniqueness case-insensitively, requires password `>= 8` characters | `routes/auth.js` (`POST /signup`) |
| **Password Hashing** | `bcryptjs` with **10 salt rounds**; plaintext passwords are never logged or returned | `routes/auth.js` |
| **Account Lockout** | **5** consecutive invalid logins trigger a **15-minute** lock (`lockUntil`); cleared upon successful login or password reset | `routes/auth.js` (`POST /login`) |
| **Rate Limiting** | `authRateLimiter` allows **20 requests / 15 minutes per IP** across login, signup, OAuth, verification, and reset endpoints | `utils/rateLimiter.js` |

### 1.2 Google OAuth 2.0

1. The frontend triggers `@react-oauth/google` and submits Google's signed ID token (`{ token }`) to `POST /api/auth/google`.
2. The backend validates the signature and audience against `GOOGLE_CLIENT_ID` via `google-auth-library`.
3. If `ENFORCE_EMAIL_VERIFICATION=true`, unverified Google accounts are rejected on login/creation; existing unlinked accounts **always** require `email_verified: true` from Google before automatic account linking is permitted.
4. **Account Linking & Provisioning**:
   - Disabled existing accounts (`!user.isActive`) are rejected (`403`) before any profile fields are updated.
   - Existing active account matched case-insensitively by `email`: links `googleId`, sets `emailVerified = true`, and populates `avatarUrl` only if previously empty (**never overwrites custom `profilePicture`**).
   - New user: provisions an account with normalized lowercase `email`, a collision-free unique handle (`generateUniqueUsername`), `authProvider: 'google'`, and Google `avatarUrl`.

---

## 2. JWT Session Lifecycle & Revocation

Sessions use `HS256`-signed JSON Web Tokens signed with `JWT_SECRET` (`expiresIn: '7d'`).

### Token Payload & Headers

```json
{
  "userId": "60d0fe4f5311236168a109ca",
  "tokenVersion": 0,
  "iat": 1766700000,
  "exp": 1767304800
}
```

The backend middleware ([`server/middleware/auth.js`](../server/middleware/auth.js)) accepts the JWT from either request header:

```http
Authorization: Bearer <jwt_token>
x-auth-token: <jwt_token>
```

> [!IMPORTANT]
> Authenticated sessions persist in `localStorage` (`token` and `user`) managed by [`client/src/utils/auth.ts`](../client/src/utils/auth.ts), which dispatches `AUTH_STATE_EVENT` whenever login state, handles, or avatars change.

### Instant Session Invalidation

Every protected request checks two server-side revocation guards on the `User` document before calling `next()`:

- **`tokenVersion`**: Bumped on sensitive state changes (such as completing a password reset). Any JWT whose embedded `tokenVersion` is older immediately fails with `401`.
- **`tokensInvalidBefore`**: Timestamp barrier rejecting any token whose `iat` precedes the barrier timestamp.

---

## 3. Role-Based Access Control (RBAC)

| Role | Access Scope | Enforcement |
| :--- | :--- | :--- |
| **`user`** (default) | Browse curriculum topics and visualizers, save notes/revisions, toggle personal solves, connect external coding handles, verify submissions, upload profile pictures, view leaderboard | `middleware/auth.js` |
| **`admin`** | Full platform control: manage topics, problems, visualizers & R2 uploads, edit verification flags/mappings, configure leaderboard rules, manage users, inspect audit logs | `middleware/auth.js` + `middleware/admin.js` |

### Admin Protection Rules

- New accounts matching `ADMIN_EMAILS` (comma-separated in `server/.env`) receive `admin` role upon signup via `getRoleForEmail()`.
- `adminOnly` rejects inactive or non-admin users with `403 Forbidden`.
- Admins cannot demote or disable their own active admin account from the User Management panel (`AdminUsersTab.tsx` / `PATCH /api/admin/users/:userId`).

---

## 4. Password Recovery & Email Verification Flows

Both flows generate cryptographically random tokens (`crypto.randomBytes(32).toString('hex')`) and store only their **SHA-256 hash** (`hashToken()`) in MongoDB.

| Flow | Endpoint | Stored Hash Field | TTL Window |
| :--- | :--- | :--- | :--- |
| **Password Reset** | `POST /api/auth/request-password-reset` -> `/reset-password/:token` | `passwordResetToken` | **15 minutes** |
| **Email Verification** | `POST /api/auth/request-email-verification` -> `/verify-email` | `emailVerificationToken` | **30 minutes** |

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Client as React Client
    participant API as Express API
    participant DB as MongoDB Atlas
    participant Resend as Resend Email API

    User->>Client: Submits registered email on Forgot Password
    Client->>API: POST /api/auth/request-password-reset (email)
    API->>DB: Lookup User by email
    alt Email Not Registered
        API-->>Client: 200 OK (Generic confirmation to prevent enumeration)
    else Email Found
        API->>API: Generate 32-byte random token & SHA-256 hash
        API->>DB: Store passwordResetToken hash & expiry (now + 15m)
        API--)Resend: Async dispatch email containing plain token link
        API-->>Client: 200 OK (Generic confirmation)
    end

    User->>Client: Opens /reset-password/:token and sets newPassword (>= 8 chars)
    Client->>API: POST /api/auth/reset-password/:token (newPassword)
    API->>API: Compute SHA-256(token)
    API->>DB: Match passwordResetToken & passwordResetExpires > now()
    alt Invalid or Expired Token
        API-->>Client: 400 Reset token is invalid or has expired
    else Valid Token
        API->>API: Hash newPassword with bcrypt (10 rounds)
        API->>DB: Clear reset fields, increment tokenVersion, set tokensInvalidBefore, reset lockout
        API-->>Client: 200 OK (Password reset successful)
    end
```

> [!CAUTION]
> Always store and query hashed verification/reset tokens (`hashToken(rawToken)`), never plaintext tokens. In `NODE_ENV=production`, email verification tokens are never echoed in API JSON responses.
