# CeeCart – Phase 4 Final Storefront Audit Report

**Audit Mode:** Read-Only (no project source files modified)  
**Authoritative Visual Reference:** `referance-html/ceencart.html`  
**Overall Readiness Assessment:** **Conditionally Ready (Needs Minor Fixes Before Phase 5)**

---

## 1. Passed Checks

- **Database Schema & Migration Idempotency (`ceencart_db`):**
  - Confirmed `.env.local` targets TiDB database `ceencart_db`.
  - Confirmed all 8 migrations (`0001_init_auth_and_rbac.sql` through `0008_init_storefront_content.sql`) are recorded in `schema_migrations`.
  - Re-ran `.\node_modules\.bin\tsx --env-file-if-exists=.env.local scripts/migrate.ts` and verified `Applied: 0 (none). Skipped: 8.`
- **Automated Test Suite (`vitest run`):**
  - `3/3` test files, `15/15` tests passed (`tests/phase2-migrations.test.ts`, `tests/phase3-security.test.ts`, `tests/phase4-storefront.test.ts`).
- **TypeScript (`tsc --noEmit`):** `0` errors.
- **ESLint (`eslint .`):** `0` errors (`9` `@next/next/no-img-element` warnings).
- **Production Build (`next build`):** Compiled and generated `34/34` routes with `0` build errors.
- **Public Data Scoping & Empty-State Safety:**
  - `storefront-service.ts` filters strictly to `p.status = 'active'` and `c.is_visible = 1`, exposing only public catalog fields.
  - No demo products, fake categories, or `img.yenomart.com` URLs exist in `src/`.
  - `HeroCarousel`, `storefront_offers`, and the `Under ₹299` strip hide automatically when no eligible TiDB rows exist; empty product sections show clean empty states.
- **Cart & Wishlist Ownership Enforcement:**
  - `/api/storefront/cart` scopes reads/writes strictly by `user_id` (from validated `auth_sessions`) or HTTP-only `ceecart_guest_cart` token, and `PATCH`/`DELETE` enforce `WHERE ci.id = ? AND ci.cart_id = ?`.
  - `/api/storefront/wishlist` returns `401 AUTH_REQUIRED` for unauthenticated `POST` requests and scopes queries by `wishlists.user_id = session.subjectId`.
  - All state-changing `/api/storefront/*` routes call `verifyCsrfOrigin(request)`.
- **Newsletter & Brevo Integration:**
  - Validates email via Zod, checks `newsletter_subscribers` for duplicates before calling Brevo, and refuses to fake success when `BREVO_API_KEY` is unconfigured or Brevo rejects the request.

---

## 2. Failed Checks

- **Live `next start` HTTP Functional Probe (Failed in Audit Environment):**
  - Probing `http://localhost:3099` with `next start -p 3099` returned `500 Internal Server Error` across all routes (`/` through `/api/storefront/wishlist`) with:
    `Error: Cannot find module './vendor-chunks/lucide-react@0.475.0_react@19.3.1.js'` and `'./vendor-chunks/mysql2@3.27.0_@types+node@22.20.8.js'`.
  - **Root Cause:** `.next/server` contains a `vendor-chunks` directory left over from an earlier `next dev` run that conflicts with `next start` production runtime. Because this audit is strictly read-only, `.next` was not deleted/rebuilt, so live runtime HTTP and browser visual/responsive verification against `next start` could not be completed in this pass.

---

## 3. Visual Differences vs. `referance-html/ceencart.html`

1. **Announcement Bar & Primary Navigation:**
   - Reference `.top` has `Help centre` and `Contact us`; Phase 4 adds a `Track order` link in `.cc-top`.
   - Reference `.nav` buttons filter `#catalog` in-page and open an `All Categories` `<dialog>` modal; Phase 4 routes them to `/products`, `/categories/[slug]`, and `/products?deals=true`.
2. **Hero Section:**
   - Reference `.hero-art` renders 3 tilted square tiles (`.t1`, `.t2`, `.t3`) plus a circular `#d6f282` `.deal-sticker` (`UP TO 50% OFF`). Phase 4 `HeroCarousel.tsx` renders a single framed image (`.cc-hero-image-frame`) from `banners.desktop_public_id` and hides `.cc-hero` completely when `banners` is empty.
3. **Product Quick View & Fallback Art:**
   - Reference product cards open an in-page Quick View `<dialog>` modal and use custom inline SVG illustrations (`art[kind]`) when `img` is empty. Phase 4 links product cards to `/products/[slug]` and uses a neutral `lucide-react` `Package` icon fallback.
4. **Contact Form:**
   - Reference downloads a `.txt` file (`Prepare message →`); Phase 4 submits to `/api/storefront/contact` via Brevo (`Send message →`).

---

## 4. Security Concerns

1. **Guest Cart Merge on Login Not Yet Implemented (Medium Functional/UX Gap):**
   - `POST /api/auth/login` and `POST /api/auth/register` do not yet merge items from `ceecart_guest_cart` into the authenticated user's TiDB `carts` row. A guest who adds items and then signs in will see their customer DB cart instead of their guest cart items.
2. **Missing Rate Limiting on Cart & Wishlist Endpoints (Low):**
   - `/api/storefront/newsletter` and `/api/storefront/contact` enforce `checkRateLimit`, whereas `/api/storefront/cart` and `/api/storefront/wishlist` currently do not. Adding per-IP rate limiting will protect TiDB write capacity against automated abuse.
3. **Checkout Form Currently Unwired (Expected for Phase 4):**
   - `/checkout` renders the layout and cart summary without order placement or payment submission (deferred to Phases 7–9 per roadmap).

---

## 5. Performance Concerns

1. **No Caching on Homepage TiDB Queries (High Free-Tier Impact):**
   - `src/app/page.tsx` sets `export const dynamic = 'force-dynamic';` and executes 6 TiDB queries on every homepage request (`getActiveBanners`, `getVisibleCategories`, `getActiveOffers`, `getActiveFaqs`, `listPublicProducts(24)`, `listPublicProducts(maxPricePaise: 29900, limit: 1)`). Adding `unstable_cache` with tag invalidation (invalidated by Phase 5 Admin mutations) is strongly recommended to minimize TiDB free-tier RU usage.
2. **Initial Mount Cart/Wishlist Fetches:**
   - `StorefrontContext.tsx` issues `GET /api/storefront/cart` and `GET /api/storefront/wishlist` on every page load, even for visitors with no session/cart cookies.
3. **Correlated Image Subqueries in `listPublicProducts`:**
   - `listPublicProducts` runs two correlated `SELECT ... FROM product_images` subqueries per returned product row. Replacing them with a single batch query (`WHERE product_id IN (...)`) will reduce query work as catalog size grows.

---

## 6. Code Quality: 9 ESLint `@next/next/no-img-element` Warnings

All 9 ESLint warnings are `@next/next/no-img-element` on dynamic `<img>` tags rendering Cloudinary URLs:
- `src/app/cart/page.tsx` (line 39)
- `src/app/page.tsx` (lines 132, 219)
- `src/components/layout/CartWishlistDrawer.tsx` (lines 64, 109)
- `src/components/storefront/HeroCarousel.tsx` (line 41)
- `src/components/storefront/ProductCard.tsx` (line 23)
- `src/components/storefront/ProductDetailClient.tsx` (lines 59, 89)

**Recommended Correction:** Replace those `<img>` tags with `next/image`'s `<Image />` using either a custom Cloudinary `loader` (so `f_auto,q_auto,w_...` is handled by Cloudinary without double-proxying through Next.js) or explicit `width`/`height` / `fill` + `sizes` attributes, which eliminates all 9 warnings and prevents layout shifts (CLS).

---

## 7. Migration History Explanation (`Applied: 8, Skipped: 0`)

- Earlier Phase 2/3 verification ran against a separate test database (`ceecart_phase2_test`), whereas `.env.local` is configured for **`ceencart_db`**.
- When `scripts/migrate.ts` ran during Phase 4 against `ceencart_db`, `schema_migrations` in `ceencart_db` was empty, so `runMigrations` executed all 8 migration files (`0001_init_auth_and_rbac.sql` through `0008_init_storefront_content.sql`) in lexical order between `2026-12-25T10:28:57.000Z` and `2026-12-25T10:29:03.000Z`, resulting in `Applied: 8, Skipped: 0`.
- Re-running `scripts/migrate.ts` during this audit confirmed `Applied: 0 (none). Skipped: 8.`

---

## 8. Outstanding Work Before / Alongside Phase 5

1. Clean `.next` (`Remove-Item -Recurse -Force .next`) and run `next build` + `next start` to verify live HTTP responses and desktop/tablet/mobile rendering in Chrome.
2. Add `unstable_cache` + `revalidateTag` on public storefront queries (`banners`, `categories`, `offers`, `faqs`, `products`) to protect TiDB free-tier limits.
3. Implement guest-to-customer cart merge on `/api/auth/login` and `/api/auth/register`, plus rate limiting on `/api/storefront/cart` and `/api/storefront/wishlist`.
4. Replace the 9 `<img>` tags with `<Image />` + Cloudinary loader to clear all ESLint warnings.
