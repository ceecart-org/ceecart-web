# CeeCart – Phase 2: Database Schema & Migration System Report

> **Status:** Phase 2 Complete (Awaiting Approval for Phase 3)  
> **Database Engine:** TiDB (MySQL-compatible protocol via `mysql2/promise`, no Prisma)  
> **Live TiDB Verification:** Not executed — no `.env.local` or live TiDB credentials/instance are present in this environment. Migration runner, locking, checksum detection, and SQL constraints were verified via automated Vitest tests against a mock TiDB executor.

---

## 1. Migration Files Created

| File | Tables Created |
| :--- | :--- |
| `migrations/0001_init_auth_and_rbac.sql` | `users`, `roles`, `admin_users`, `password_resets`, `addresses` |
| `migrations/0002_init_catalog.sql` | `categories`, `products`, `product_variants`, `product_images` |
| `migrations/0003_init_cart_wishlist.sql` | `carts`, `cart_items`, `wishlists`, `wishlist_items` |
| `migrations/0004_init_orders_payments.sql` | `orders`, `order_items`, `inventory_reservations`, `order_status_history`, `payments`, `payment_transactions`, `refunds` |
| `migrations/0005_init_cms_settings.sql` | `coupons`, `coupon_usage`, `banners`, `shipping_settings`, `cod_settings`, `store_settings` |
| `migrations/0006_init_messaging_audit.sql` | `email_outbox`, `email_logs`, `audit_logs`, `system_error_logs` |

*(Plus `schema_migrations` and `schema_migration_lock` managed automatically by `src/lib/db/migrator.ts`.)*

---

## 2. Tables, Important Fields, Relationships & Indexes

### Identity, RBAC & Addresses (`0001`)
- **`users`**: `id`, `email` (`UNIQUE`), `password_hash`, `full_name`, `phone` (`INDEX`), `is_active` (`INDEX`), `email_verified_at`, timestamps.
- **`roles`**: `id`, `name` (`UNIQUE`), `permissions_json` (`JSON`).
- **`admin_users`**: `id`, `email` (`UNIQUE`), `password_hash`, `full_name`, `role_id` (`FK -> roles.id ON DELETE RESTRICT`), `is_active`, `last_login_at`.
- **`password_resets`**: `id`, `user_type` (`customer` | `admin`), `user_id`, `token_hash` (`UNIQUE`), `expires_at`, `used_at`, `INDEX(user_type, user_id)`.
- **`addresses`**: `id`, `user_id` (`FK -> users.id ON DELETE CASCADE`), `full_name`, `phone`, `line1`, `line2`, `city`, `state`, `postal_code`, `country`, `is_default`, `INDEX(user_id, is_default)`.

### Product Catalog (`0002`)
- **`categories`**: `id`, `parent_id` (`FK -> categories.id ON DELETE SET NULL`), `name`, `slug` (`UNIQUE`), `description`, `image_public_id`, `is_visible`, `sort_order`, `seo_title`, `seo_description`, `INDEX(parent_id, is_visible, sort_order)`.
- **`products`**: `id`, `category_id` (`FK -> categories.id ON DELETE RESTRICT`), `subcategory_id` (`FK -> categories.id ON DELETE SET NULL`), `name`, `slug` (`UNIQUE`), `sku` (`UNIQUE`), `selling_price_paise` (`BIGINT UNSIGNED`), `original_price_paise` (`BIGINT UNSIGNED`), `stock_qty`, `reserved_qty`, `availability_status`, `weight_grams`, `dimensions_json`, `has_variants`, `status`, `seo_title`, `seo_description`. Composite indexes: `(status, category_id, subcategory_id)`, `(status, selling_price_paise)`, `(stock_qty, reserved_qty)`.
- **`product_variants`**: `id`, `product_id` (`FK -> products.id ON DELETE CASCADE`), `sku` (`UNIQUE`), `attributes_json`, `selling_price_paise`, `original_price_paise`, `stock_qty`, `reserved_qty`, `weight_grams`, `is_active`, `INDEX(product_id, is_active)`.
- **`product_images`**: `id`, `product_id` (`FK -> products.id ON DELETE CASCADE`), `variant_id` (`FK -> product_variants.id ON DELETE SET NULL`), `cloudinary_public_id`, `alt_text`, `width`, `height`, `format`, `bytes`, `sort_order`, `is_primary`, `INDEX(product_id, sort_order, is_primary)`.

### Carts & Wishlists (`0003`)
- **`carts`**: `id`, `user_id` (`UNIQUE`, `FK -> users.id ON DELETE CASCADE`), `guest_token` (`UNIQUE`).
- **`cart_items`**: `id`, `cart_id` (`FK -> carts.id ON DELETE CASCADE`), `product_id` (`FK -> products.id ON DELETE CASCADE`), `variant_id` (`NULL`, `FK -> product_variants.id ON DELETE CASCADE`), `variant_key` (`GENERATED ALWAYS AS (COALESCE(variant_id, 0)) STORED`), `quantity`. Enforces `UNIQUE(cart_id, product_id, variant_key)` so `NULL` `variant_id` rows cannot duplicate.
- **`wishlists`** & **`wishlist_items`**: `UNIQUE(user_id)` and `UNIQUE(wishlist_id, product_id)` with `ON DELETE CASCADE`.

### Orders, Inventory Reservations, Payments & Refunds (`0004`)
- **`orders`**: `id`, `order_number` (`UNIQUE`), `user_id` (`NULL`, `FK -> users.id ON DELETE SET NULL`), `is_guest`, `guest_email`, `guest_phone`, `guest_tracking_token_hash` (`UNIQUE`), `status` (`awaiting_payment`, `pending`, `processing`, `shipped`, `delivered`, `cancelled`, `payment_failed`, `needs_refund`), `payment_mode` (`online` | `cod_advance`), `payment_status` (`unpaid`, `advance_paid`, `paid`, `partially_refunded`, `refunded`, `failed`), `subtotal_paise`, `discount_paise`, `shipping_paise`, `total_paise`, `advance_required_paise`, `advance_paid_paise`, `remaining_cod_paise`, `refunded_paise`, `reservation_expires_at`, `coupon_code`, `shipping_address_json`, tracking fields.
- **`order_items`**: `id`, `order_id` (`FK -> orders.id ON DELETE CASCADE`), `product_id` (`FK -> products.id ON DELETE RESTRICT`), `variant_id` (`FK -> product_variants.id ON DELETE SET NULL`), price/name/SKU snapshots, `quantity`, `line_total_paise`.
- **`inventory_reservations`**: `id`, `order_id` (`FK -> orders.id ON DELETE CASCADE`), `product_id`, `variant_id`, `variant_key` (`GENERATED ALWAYS AS (COALESCE(variant_id, 0)) STORED`), `quantity`, `status` (`active`, `committed`, `released`, `expired`), `expires_at`. Enforces `UNIQUE(order_id, product_id, variant_key)` and `INDEX(status, expires_at)`.
- **`order_status_history`**: `id`, `order_id` (`FK -> orders.id ON DELETE CASCADE`), `from_status`, `to_status`, `changed_by_type`, `changed_by_id`, `reason`, `INDEX(order_id, created_at)`.
- **`payments`**: `id`, `order_id` (`FK -> orders.id ON DELETE RESTRICT`), `gateway`, `purpose` (`full_order` | `cod_advance`), `amount_paise`, `status`, `txnid` (`UNIQUE`), `mihpayid` (`INDEX`), `payment_method`, `INDEX(status, purpose)`.
- **`payment_transactions`**: `id`, `payment_id` (`FK -> payments.id ON DELETE CASCADE`), `event_source`, `idempotency_key` (`UNIQUE`), `gateway_status`, `hash_verified`, `raw_payload_json`.
- **`refunds`**: `id`, `order_id` (`FK -> orders.id ON DELETE RESTRICT`), `payment_id` (`FK -> payments.id ON DELETE RESTRICT`), `refund_token` (`UNIQUE`), `type` (`full` | `partial`), `amount_paise`, `reason`, `status`, `gateway_refund_id`, `initiated_by_type`, `initiated_by_id`, `raw_response_json`.

### CMS, Settings, Messaging & Audit (`0005` & `0006`)
- **`coupons`** (`UNIQUE(code)`) & **`coupon_usage`** (`UNIQUE(coupon_id, order_id)`, supports `user_id` or `guest_email`).
- **`banners`** (`INDEX(is_active, sort_order, starts_at, ends_at)`).
- **`shipping_settings`**, **`cod_settings`**, **`store_settings`**.
- **`email_outbox`** (`UNIQUE(idempotency_key)`, `INDEX(status, next_retry_at)`), **`email_logs`**, **`audit_logs`**, **`system_error_logs`**.

---

## 3. Migration System & Database Utilities Created

- `src/lib/db/migrator.ts` — Forward-only migration runner:
  - Uses `schema_migration_lock` row-level locking with 15-minute stale-lock recovery to prevent concurrent execution on TiDB.
  - Computes LF-normalized SHA-256 checksums and throws `MigrationChecksumError` if an applied migration is modified.
  - Splits SQL statements and executes sequentially; only inserts into `schema_migrations` after every statement in a file succeeds (safe for TiDB DDL auto-commit).
- `scripts/migrate.ts` — CLI entry point (`pnpm run db:migrate`).
- `src/lib/db/transaction.ts` — `withTransaction()` helper using `getDbPool().getConnection()`, `beginTransaction()`, `commit()`, `rollback()`, and `release()`.
- `src/lib/db/query.ts` — Parameterized `queryRows()`, `queryOne()`, `executeWrite()`, and `buildPagination()` helpers.

---

## 4. Verification & Test Results

| Check | Command | Actual Result |
| :--- | :--- | :--- |
| **Phase 2 Migration & Schema Tests** | `node ./node_modules/vitest/vitest.mjs run` (`tests/phase2-migrations.test.ts`) | **Passed** (`7/7` tests passed: 6 migration files & 30 tables present, critical constraints verified, LF/CRLF checksum parity, SQL statement splitting, idempotent re-run skipping, checksum tamper detection, concurrent lock rejection, partial-failure safety). |
| **TypeScript Strict Check** | `node ./node_modules/typescript/bin/tsc --noEmit` | **Passed** (0 errors). |
| **ESLint Check** | `.\node_modules\.bin\eslint.CMD .` | **Passed** (0 errors, 0 warnings). |
| **Production Build** | `node ./node_modules/next/dist/bin/next build` | **Passed** (exit code 0). |
| **Live TiDB Migration Run** | Not run | **Not tested** — no live TiDB credentials or running TiDB instance available in this workspace. |

---

## 5. Compatibility Notes, Remaining Risks & Incomplete Work

- **TiDB Generated Column Compatibility:** `cart_items` and `inventory_reservations` use `GENERATED ALWAYS AS (COALESCE(variant_id, 0)) STORED` to enforce uniqueness when `variant_id` is `NULL`. This is supported in TiDB, but **must be verified against the target TiDB Serverless cluster** once credentials are added to `.env.local` in Phase 2/3.
- **Live TiDB Execution Pending:** Running `pnpm run db:migrate` against a real TiDB database remains pending until `.env.local` is configured with TiDB credentials.
- **UI Confirmation:** No storefront UI, admin UI, or demo seed data was created.

**Next Step:** Waiting for your review and approval before beginning **Phase 3** (authentication and security infrastructure).
