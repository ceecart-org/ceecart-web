# CeeCart – Phase 2 Final TiDB Compatibility Verification Report

> **Verification Status:** **PASSED (Live TiDB Verified)**  
> **TiDB Server Version:** `8.0.11-TiDB-v8.5.3-serverless`  
> **Test Database Used:** Dedicated isolated empty database `ceecart_phase2_test` (left existing `ceencart_db` and its 14 pre-existing tables completely untouched).  
> **Secrets Protection:** No database credentials, hostnames, usernames, or passwords are included in this report or in any logs.

---

## 1. Real TiDB Issues Discovered & Fixed During Live Verification

1. **`DATABASE_URL` Host-Only Value Handling (`src/lib/db/config.ts`, `src/config/env.ts`):**
   - Initial connection failed with `TypeError: Invalid URL` when `DATABASE_URL` contained a bare hostname instead of a `mysql://` URI while `DB_HOST` / `DB_USER` / `DB_NAME` were also configured.
   - **Fix:** Updated `buildPoolOptionsFromEnv()` and `isDatabaseConfigured()` to treat `DATABASE_URL` as a URI only when it matches `/^mysql2?:\/\//i`, otherwise falling back cleanly to discrete `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`.
2. **TiDB `STORED` Generated Column + `ON DELETE CASCADE` Foreign Key Restriction (`0003` & `0004`):**
   - On first live run, `0001_init_auth_and_rbac.sql` and `0002_init_catalog.sql` succeeded, and `0003_init_cart_wishlist.sql` failed at statement 2/4 (`cart_items`) with: `Cannot add foreign key constraint`.
   - **Cause:** TiDB/MySQL does not allow a `FOREIGN KEY ... ON DELETE CASCADE` / `ON UPDATE CASCADE` on a base column (`variant_id`) of a `STORED` generated column (`variant_key`).
   - **Fix:** Changed `variant_key` in `migrations/0003_init_cart_wishlist.sql` (`cart_items`) and `migrations/0004_init_orders_payments.sql` (`inventory_reservations`) from `STORED` to `VIRTUAL` (`GENERATED ALWAYS AS (COALESCE(variant_id, 0)) VIRTUAL`), which TiDB supports with `UNIQUE KEY` and `ON DELETE CASCADE` foreign keys.
   - **Failure Recovery Observed:** Because `0003` failed before completion, `schema_migrations` did **not** record `0003`. Re-running `scripts/migrate.ts` automatically skipped `0001` & `0002` and applied `0003`–`0006` cleanly.

---

## 2. Live TiDB Verification Results (`ceecart_phase2_test`)

| Verification Step | Actual Result |
| :--- | :--- |
| **1. TiDB Connectivity & Version** | Connected over TLSv1.2+. `SELECT VERSION()` returned `8.0.11-TiDB-v8.5.3-serverless`. |
| **2. Isolated Test Database** | Created empty `ceecart_phase2_test` (`0` tables); existing `ceencart_db` (`14` tables) was never modified. |
| **3. Run All 6 Migrations** | `Applied: 4 (0003_init_cart_wishlist.sql, 0004_init_orders_payments.sql, 0005_init_cms_settings.sql, 0006_init_messaging_audit.sql). Skipped: 2.` (after `0001` & `0002` had already succeeded). |
| **4. Repeat Migration Run (Idempotency)** | `Applied: 0 (none). Skipped: 6.` Zero duplicate migrations or schema changes. |
| **5. `INFORMATION_SCHEMA` Inspection** | **32 tables** total (all **30** schema tables + `schema_migrations` + `schema_migration_lock`). **31** foreign key constraints, **55** unique indexes/PKs, and `VIRTUAL GENERATED` `variant_key` columns verified on `cart_items` and `inventory_reservations`. |
| **6. Migration History & Lock State** | `schema_migrations` contains all 6 filenames with SHA-256 checksums and UTC `applied_at` timestamps; `schema_migration_lock` row `id=1` is released (`is_locked = 0`, `locked_by = null`). |
| **7. Nullable `variant_id` Uniqueness** | Verified inside a rolled-back transaction on `ceecart_phase2_test`: inserting a second `cart_items` row with `(cart_id, product_id, variant_id = NULL)` threw `Duplicate entry` as required. |
| **8. Concurrent Lock & Checksum Tamper** | Verified on live TiDB: setting `is_locked = 1` caused `runMigrations()` to throw `MigrationLockError`; modifying `0001` in a temp copy caused `runMigrations()` to throw `MigrationChecksumError`. |

---

## 3. Code Quality & Build Verification

- **Vitest (`tests/phase2-migrations.test.ts`):** `7/7` passed.
- **TypeScript (`tsc --noEmit`):** Passed (0 errors).
- **ESLint (`.\node_modules\.bin\eslint.CMD .`):** Passed (0 errors, 0 warnings).
- **Production Build (`next build`):** Passed (clean `.next` build, exit code 0).

---

## 4. Unresolved Issues

- None for Phase 2. Note that `ceecart_phase2_test` remains in TiDB as a clean migrated test database; `ceencart_db` was not modified.
- **Phase 3 Gate:** Phase 3 (Authentication & Security) has **not** been started. Waiting for your approval to begin Phase 3.
