# CeeCart – Phase 4B: Storefront Corrections & Final Verification Report

**Status:** Complete (waiting for user approval before Phase 5)  
**Database Target:** `ceencart_db` (TiDB, unchanged)

---

## 1. Issues Found and Fixes Made

1. **Stale `.next` Production Server Issue:**
   - **Cause:** `.next/server` contained a `vendor-chunks` directory from an earlier `next dev` session, causing `next start` to throw `Cannot find module './vendor-chunks/...'`.
   - **Fix:** Removed generated `.next` build artifacts and executed a clean `next build`. Live `next start -p 3099` then booted cleanly with empty stderr.
2. **Live `ceencart_db` Schema Alignment (Genuine HTTP 500 Fixed):**
   - **Cause:** Probing `GET /api/storefront/products` on `next start` uncovered `ER_BAD_FIELD_ERROR: Unknown column 'p.subcategory_id' in 'on clause'`. Inspecting `ceencart_db` showed that `products`, `categories`, `product_images`, `product_variants`, `carts`, and `cart_items` pre-existed in `ceencart_db` with columns such as `price`/`mrp` (INR decimal), `stock`, `is_active`, `deleted_at`, `meta_title`, `display_order`, `public_id`/`url`, and `carts.session_id` (instead of `guest_token`).
   - **Fix:** Updated `src/lib/services/storefront-service.ts` and `src/lib/services/cart-wishlist-service.ts` to query the exact live `ceencart_db` columns without altering existing database tables or data, converting INR decimals to integer paise via `toPaise(...)`.
3. **Guest-to-Customer Cart Merge on Login:**
   - Implemented `mergeGuestCartIntoCustomer(guestToken, userId)` inside `withTransaction` in `src/lib/services/cart-wishlist-service.ts` and wired it into `POST /api/auth/login` (clearing `ceecart_guest_cart` after merge).
4. **Cart & Wishlist API Rate Limiting:**
   - Added server-side IP/session rate limiting to `GET/POST/PATCH/DELETE /api/storefront/cart` and `GET/POST /api/storefront/wishlist`.
5. **Cloudinary Image Optimization (`0` ESLint Warnings):**
   - Created `src/components/storefront/CloudinaryImage.tsx` using `next/image` with a passthrough Cloudinary loader so pre-optimized `f_auto,q_auto` Cloudinary URLs are not double-proxied through Next.js image optimization. Replaced all 9 `<img>` occurrences while preserving exact CSS aspect ratios, `object-fit`, and responsive `sizes`.
6. **Public Storefront Query Caching:**
   - Added `src/lib/services/storefront-cache.ts` using `unstable_cache` (60s TTL for banners/categories/offers/products, 300s for FAQs) with explicit cache tags and `invalidateStorefrontCache()` for Phase 5 admin mutations.

---

## 2. Files Changed

### Created
- `src/components/storefront/CloudinaryImage.tsx`
- `src/lib/services/storefront-cache.ts`
- `ceecart-phase-4B-corrections-report.md`

### Modified
- `src/lib/services/storefront-service.ts`
- `src/lib/services/cart-wishlist-service.ts`
- `src/app/api/auth/login/route.ts`
- `src/app/api/storefront/cart/route.ts`
- `src/app/api/storefront/wishlist/route.ts`
- `src/components/storefront/ProductCard.tsx`
- `src/components/storefront/HeroCarousel.tsx`
- `src/components/storefront/ProductDetailClient.tsx`
- `src/components/layout/CartWishlistDrawer.tsx`
- `src/app/cart/page.tsx`
- `src/app/page.tsx`
- `tests/phase4-storefront.test.ts`

---

## 3. Cart Merge Security & Test Evidence

- **Ownership & Atomicity:** `mergeGuestCartIntoCustomer` is only invoked inside `POST /api/auth/login` *after* `loginCustomer()` verifies credentials and returns the authenticated `user.id`. It runs inside `withTransaction` (`SELECT ... FOR UPDATE` on both guest and customer `carts`), validates `guestToken.length >= 32` and `userId > 0`, skips inactive/soft-deleted products and invalid variants, caps merged quantities at live stock (`Math.min(availableStock, existingQty + qtyToAdd)`), and deletes the guest cart row at commit.
- **Automated Tests (`tests/phase4-storefront.test.ts`):**
  - Rejects invalid guest tokens or non-positive `userId` without starting a transaction.
  - Merges simple and variant items, caps combined quantity at available stock, and skips inactive products.

---

## 4. Rate-Limit Implementation & Limitations

- **Limits Applied (via `src/lib/security/rate-limit.ts`):**
  - `/api/storefront/cart`: `120` reads/min per IP (`GET`), `60` writes/min per IP (`POST`, `PATCH`, `DELETE`).
  - `/api/storefront/wishlist`: `120` reads/min per IP (`GET`), `30` unauthenticated attempts/min per IP, `60` writes/min per `ip:userId` (`POST`).
- **Bypass Prevention:** Keys use server-derived `getClientIp(request)` and validated `session.subjectId`, never client-submitted identifiers.
- **Multi-Instance Limitation:** `src/lib/security/rate-limit.ts` uses a process-local in-memory `Map`. It protects a single Node.js instance but is **not distributed** across multiple horizontally scaled application instances (would require Redis/Upstash or edge rate limiting in multi-instance production).

---

## 5. Image Optimization & Caching Decisions

- **Image Optimization:** All 9 `@next/next/no-img-element` warnings were resolved via `CloudinaryImage` (`next/image` with passthrough loader, responsive `sizes`, `priority` on hero/detail primary images, lazy loading elsewhere).
- **Caching Decisions:** Only public, non-personalized queries on `/` are wrapped in `unstable_cache` (`storefront:banners`, `storefront:categories`, `storefront:offers`, `storefront:faqs`, `storefront:products`). Customer carts, wishlists, auth/account endpoints, and dynamic filter/search queries remain uncached (`force-dynamic`).

---

## 6. Verification Results

| Check | Command / Target | Actual Result |
| :--- | :--- | :--- |
| TypeScript | `.\node_modules\.bin\tsc --noEmit` | Passed (`0` errors) |
| ESLint | `.\node_modules\.bin\eslint .` | Passed (`0` errors, `0` warnings) |
| Vitest | `.\node_modules\.bin\vitest run` | Passed (`3/3` files, `20/20` tests passed, including cart merge & 429 rate-limit tests) |
| Production Build | `.\node_modules\.bin\next build` | Passed (`34/34` routes compiled cleanly) |
| Migration Idempotency | `.\node_modules\.bin\tsx --env-file-if-exists=.env.local scripts/migrate.ts` | Passed (`Applied: 0 (none). Skipped: 8.` on `ceencart_db`) |
| Live `next start` HTTP Checks | `http://localhost:3099` (`22` storefront/API routes + `404` product slug) | Passed: all `22` routes returned `200`, `/products/nonexistent-slug` returned `404`, `STDERR` empty |

*(Note: Verification used live HTTP requests against `next start`, not interactive Chrome browser automation.)*

---

## 7. Remaining Known Issues

1. **In-Memory Rate Limiter:** Not shared across multiple Node.js instances in horizontally scaled deployments.
2. **Empty Live Catalog:** `ceencart_db` currently has no active products/banners until Phase 5 Admin CRUD is built, so `/products/[slug]` with a live product could only be verified for `404` handling via HTTP (`200` on `/products`, `/categories/fashion`, `/search`).
3. **Browser Visual Inspection:** Interactive Chrome desktop/tablet/mobile layout inspection remains to be performed once real products/banners are added in Phase 5.

**Phase 4B Status:** Complete. Waiting for user approval before starting Phase 5.
