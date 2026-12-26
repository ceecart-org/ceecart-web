# CeeCart – Phase 3: Authentication & Security Infrastructure Report

> **Status:** Phase 3 Complete (Awaiting Approval for Phase 4)  
> **UI Confirmation:** No storefront UI, admin UI, fake users, or sample orders were created.

---

## 1. Authentication Architecture

CeeCart uses two strictly isolated, database-backed authentication domains stored in TiDB:
- **Customer Authentication (`users` + `ceecart_cust_sid`):** 7-day HTTP-only session cookies, Argon2id password hashing, email verification (`email_verifications`), password reset (`password_resets`), and optional post-purchase guest order claiming.
- **Admin Authentication (`admin_users` + `roles` + `ceecart_admin_sid`):** 8-hour HTTP-only session cookies, no public registration, strict `is_active` validation, granular RBAC permission enforcement, and immutable `audit_logs` for login successes, failures, blocked attempts, and logouts.
- **Guest Checkout Compatibility:** Guest orders (`orders.is_guest = 1`, `user_id = NULL`) remain completely independent of customer sessions and are tracked via a 256-bit cryptographically random token whose SHA-256 hash is stored in `orders.guest_tracking_token_hash`.

---

## 2. Customer & Admin Workflows Implemented

### Customer Endpoints
- `POST /api/auth/register` — Zod validation, duplicate email check, Argon2id hashing, 24-hour email verification token creation, and non-blocking Brevo verification email queueing (`email_outbox`).
- `POST /api/auth/verify-email` — Single-use, expiration-checked verification inside a TiDB transaction (`FOR UPDATE`).
- `POST /api/auth/login` — Rate-limited (15/15m per IP, 10/15m per email), Argon2id verification, `is_active` check, session fixation protection (revokes previous token & issues new 256-bit token).
- `POST /api/auth/logout` — Revokes active session in `auth_sessions` and clears cookie.
- `GET /api/auth/me` — Server-side `requireCustomer()` validation.
- `POST /api/auth/forgot-password` — Anti-enumeration response, 1-hour single-use `password_resets` token, Brevo outbox queueing.
- `POST /api/auth/reset-password` — Transactional single-use token validation, Argon2id re-hash, and `revokeAllSubjectSessions('customer', userId)`.
- `POST /api/auth/claim-guest-orders` — Links `is_guest = 1` orders matching the authenticated customer's **verified** email (`email_verified_at IS NOT NULL`) and logs to `audit_logs`.

### Admin Endpoints & Initial Admin Procedure
- `POST /api/admin/auth/login` — Rate-limited (10/15m per IP, 5/15m per email), Argon2id check, `is_active` check, `last_login_at` update, `audit_logs` recording.
- `POST /api/admin/auth/logout` — Revokes admin session and logs `admin_logout`.
- `GET /api/admin/auth/me` — Server-side `requireAdmin()` validation returning role and permissions.
- **Initial Admin Seeding (`scripts/seed-admin.ts` / `pnpm run db:seed-admin`):** Bootstraps `super_admin` (`["*"]`) and the first admin user from `ADMIN_INIT_EMAIL`, `ADMIN_INIT_PASSWORD` (min 12 chars), and `ADMIN_INIT_NAME`—never hardcoding any password.

### Guest Order Tracking Endpoint
- `POST /api/orders/track` — Rate-limited (20/15m per IP), constant-time SHA-256 verification of `token` against `guest_tracking_token_hash`, returning only non-PII status and shipment tracking fields (`orderNumber`, `status`, `paymentMode`, `paymentStatus`, totals, `trackingCarrier`, `trackingNumber`, `trackingUrl`).

---

## 3. Session, Cookie & RBAC Security

- **Cookies (`src/lib/security/session.ts`):** `httpOnly: true`, `secure: NODE_ENV === 'production'`, `sameSite: 'lax'`, `path: '/'`, storing only a 256-bit random token while TiDB stores `SHA-256(token)`.
- **RBAC (`src/lib/security/rbac.ts`):** `requireAdmin(requiredPermission?)` validates the session cookie against `auth_sessions` (`revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()`), checks `admin_users.is_active = 1`, and enforces `roles.permissions_json` (`*` or granular permissions such as `orders:refund`, `orders:override_payment`, `settings:write`).
- **CSRF (`src/lib/security/csrf.ts`):** `verifyCsrfOrigin()` enforces same-origin `Origin` / `Referer` validation on all state-changing auth endpoints.
- **Rate Limiting (`src/lib/security/rate-limit.ts`):** In-memory fixed-window limiter returning HTTP `429` with `Retry-After` header.
- **Brevo Guard (`src/lib/integrations/brevo.ts`):** Writes to `email_outbox` with `idempotency_key` and skips live HTTP calls if `BREVO_API_KEY` or `BREVO_SENDER_EMAIL` is unset or a placeholder.

---

## 4. Database Changes

Added forward-only migration `migrations/0007_init_sessions_verification.sql`:
- `auth_sessions` (`id`, `session_token_hash` `UNIQUE`, `subject_type`, `subject_id`, `ip_address`, `user_agent`, `expires_at`, `revoked_at`, `created_at`)
- `email_verifications` (`id`, `user_id` `FK -> users.id ON DELETE CASCADE`, `token_hash` `UNIQUE`, `expires_at`, `used_at`, `created_at`)

Applied cleanly to `ceecart_phase2_test` (`Applied: 1 (0007_init_sessions_verification.sql). Skipped: 6.`).

---

## 5. Verification & Test Results

| Check | Scope & Command | Actual Result |
| :--- | :--- | :--- |
| **Vitest Unit & Security Suite** | `node ./node_modules/vitest/vitest.mjs run` (`tests/phase2-migrations.test.ts`, `tests/phase3-security.test.ts`) | **13/13 passed** (Argon2id hash/verify, 256-bit token & constant-time compare, Zod schemas, rate limit 429 + `Retry-After`, CSRF origin enforcement, RBAC permissions, plus all 7 Phase 2 migration tests). |
| **Live TiDB Auth Integration** | `test_phase3_live.ts` against `ceecart_phase2_test` | **Passed (`ALL_PASSED`)**: customer creation, single-use email verification, active/revoked/expired session checks, single-use password reset, admin Argon2id & RBAC role, guest tracking token constant-time match, and verified guest order claiming (all test rows cleaned up). |
| **TypeScript Strict Check** | `node ./node_modules/typescript/bin/tsc --noEmit` | **Passed** (0 errors). |
| **ESLint & Production Build** | `.\node_modules\.bin\eslint.CMD .` & `next build` | **Passed** (0 lint errors/warnings; `next build` compiled all 16 routes cleanly). |

---

## 6. Remaining Security Risks

- **In-Memory Rate Limiter Scope:** The current rate limiter in `src/lib/security/rate-limit.ts` is per-Node-process; in multi-instance serverless deployments, brute-force limits are per-instance unless backed by a shared store (acceptable for initial free-tier launch, easy to swap later).
- **Email Verification & Reset Delivery:** Brevo HTTP delivery is gated on real `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` credentials in `.env.local` (currently queued in `email_outbox` without sending when placeholders/unconfigured).

**Next Step:** Waiting for your review and approval before beginning **Phase 4** (and awaiting your website design before implementing any customer-facing storefront UI).
