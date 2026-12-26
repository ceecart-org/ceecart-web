# CeeCart – Project Architecture & Implementation Plan

> **Document Status:** Phase 0 Deliverable (Architecture & Technical Planning)  
> **Workspace:** `c:\Users\bijul\OneDrive\Documents\ekodrix-officials\ceecart`  
> **Environment Verified:** Node.js `v22.14.0`, npm `10.9.2`, pnpm `11.1.2`, Git `2.47.1.windows.2` (empty workspace, no existing source or database files)  
> **UI Gate:** No storefront UI or design assumptions will be implemented until the user provides the official design and approves Phase 4.

---

## 1. Recommended Architecture

CeeCart will be built as a **modular monolith on Next.js App Router (TypeScript strict mode)** with a strict separation between presentation, API transport, domain services, third-party adapters, and raw SQL data access.

### 1.1 Architectural Principles
- **Server-First Rendering:** Use React Server Components (RSC) by default for storefront and admin data loading. Restrict `'use client'` strictly to interactive islands (cart drawer, variant selector, filters, forms, charts).
- **Zero-Trust Server Authority:** All prices, discounts, shipping fees, COD advance amounts, stock checks, and payment statuses are computed and verified exclusively on the server using trusted TiDB records.
- **No Heavy ORMs:** Use `mysql2/promise` with parameterized raw SQL queries and explicit transactions—no Prisma, no query-builder bloat.
- **Financial Precision:** All monetary calculations in TypeScript are performed in **integer minor units (paise)** (`100 paise = ₹1.00`) to eliminate IEEE-754 floating-point rounding errors, and stored in TiDB as `BIGINT` minor units or `DECIMAL(12,2)` (with integer paise conversion at the repository boundary).
- **Clean Separation of Concerns:** Route handlers (`app/api/**`) and Server Components (`app/**`) never contain raw SQL or business logic; they validate input with Zod, enforce auth/RBAC, and delegate to `lib/services/**` which coordinate `lib/db/**` repositories.

### 1.2 High-Level System Architecture

```mermaid
flowchart TB
    Client["Browser / Mobile Client (Storefront & Admin UI)"]
    CDN["Cloudinary CDN (f_auto, q_auto, responsive)"]
    NextApp["Next.js App Router (RSC + Route Handlers)"]
    Auth["Auth & RBAC Layer (HTTP-only Cookies + Argon2id)"]
    Services["Domain Services (Catalog, Cart, Checkout, Order, Analytics, Settings)"]
    DBLayer["TiDB Data Layer (mysql2/promise Pool + Parameterized SQL)"]
    TiDB[("TiDB Cloud (Primary Relational DB)")]
    PayU["PayU Payment Gateway (Hosted Checkout + Webhook/Verify API)"]
    Brevo["Brevo Transactional Email API"]
    CloudAPI["Cloudinary Upload API (Signed Direct Uploads)"]

    Client -->|"HTTPS / SSR / API"| NextApp
    Client -->|"Image Delivery"| CDN
    Client -->|"Direct Signed Upload (Admin)"| CloudAPI
    Client -->|"Payment Redirect"| PayU
    NextApp --> Auth
    Auth --> Services
    Services --> DBLayer
    DBLayer -->|"TLS + Pooled MySQL Protocol"| TiDB
    Services -->|"Server Hash & Verify"| PayU
    PayU -->|"Callback & Webhook"| NextApp
    Services -->|"Outbox / Transactional Send"| Brevo
    Services -->|"Signature & Asset Delete"| CloudAPI
```

---

## 2. Recommended Project Folder Structure

```text
ceecart/
├── migrations/                        # Forward-only numbered SQL migrations
│   ├── 0001_init_auth_and_rbac.sql
│   ├── 0002_init_catalog.sql
│   ├── 0003_init_cart_wishlist.sql
│   ├── 0004_init_orders_payments.sql
│   ├── 0005_init_cms_settings.sql
│   └── 0006_init_messaging_audit.sql
├── scripts/
│   ├── migrate.ts                     # Idempotent SQL migration runner
│   └── seed-admin.ts                  # One-time CLI to bootstrap initial super-admin
├── public/                            # Static assets only (robots/favicon; no demo product images)
├── src/
│   ├── app/
│   │   ├── (storefront)/              # Public customer-facing routes (awaiting user design)
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx               # Homepage (dynamic banners, categories, featured)
│   │   │   ├── products/
│   │   │   │   ├── page.tsx           # Dynamic listing, search, filter, sort, pagination
│   │   │   │   └── [slug]/page.tsx    # Dynamic PDP + JSON-LD + metadata
│   │   │   ├── category/[slug]/page.tsx
│   │   │   ├── cart/page.tsx
│   │   │   ├── wishlist/page.tsx
│   │   │   ├── checkout/page.tsx
│   │   │   ├── track-order/page.tsx   # Secure guest order lookup & tracking
│   │   │   ├── account/               # Profile, addresses, order history, order detail/tracking
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   ├── reset-password/page.tsx
│   │   │   ├── about/page.tsx
│   │   │   ├── contact/page.tsx
│   │   │   └── policies/              # Privacy, Terms, Shipping & Returns
│   │   ├── admin/                     # Role-protected Admin Dashboard
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx               # Real-time SQL analytics & operational health
│   │   │   ├── products/
│   │   │   ├── categories/
│   │   │   ├── banners/
│   │   │   ├── orders/
│   │   │   ├── customers/
│   │   │   ├── coupons/
│   │   │   └── settings/              # Store, Shipping, PayU, COD Advance, SEO, Email, Security
│   │   ├── api/
│   │   │   ├── health/route.ts
│   │   │   ├── auth/                  # register, login, logout, reset-password, me
│   │   │   ├── products/route.ts
│   │   │   ├── cart/route.ts
│   │   │   ├── wishlist/route.ts
│   │   │   ├── checkout/route.ts
│   │   │   ├── orders/track/route.ts  # Rate-limited guest order tracking endpoint
│   │   │   ├── payments/payu/
│   │   │   │   ├── callback/route.ts  # Browser return POST handler
│   │   │   │   ├── webhook/route.ts   # Server-to-server webhook handler
│   │   │   │   └── retry/route.ts
│   │   │   └── admin/                 # Protected admin endpoints (cloudinary/sign, CRUD, analytics)
│   │   ├── sitemap.ts                 # Dynamic XML sitemap from TiDB
│   │   └── robots.ts                  # Dynamic robots.txt
│   ├── components/
│   │   ├── ui/                        # Reusable accessible primitives
│   │   ├── storefront/                # Storefront components (built in Phase 4 after design)
│   │   └── admin/                     # Admin dashboard components (tables, forms, charts)
│   ├── config/
│   │   ├── env.ts                     # Strict Zod-validated server/client env loader
│   │   └── constants.ts
│   ├── lib/
│   │   ├── db/
│   │   │   ├── pool.ts                # mysql2/promise singleton pool with TLS
│   │   │   ├── transaction.ts         # withTransaction() helper
│   │   │   └── repositories/          # Pure parameterized SQL per domain
│   │   ├── services/                  # Business logic (checkout, cod, order, analytics, catalog)
│   │   ├── integrations/
│   │   │   ├── payu.ts                # Hash generation, verification, Verify API client
│   │   │   ├── cloudinary.ts          # Signature generation, asset deletion, URL builder
│   │   │   └── brevo.ts               # Transactional API client + template renderer + outbox
│   │   ├── security/
│   │   │   ├── password.ts            # Argon2id / bcrypt hashing
│   │   │   ├── session.ts             # Signed HTTP-only cookie session management
│   │   │   ├── rbac.ts                # Role & permission guards
│   │   │   ├── csrf.ts                # Origin / double-submit CSRF checks
│   │   │   └── rate-limit.ts          # In-memory / DB-backed rate limiter
│   │   ├── validators/                # Zod schemas for all inputs
│   │   └── utils/                     # Money (paise), slugify, pagination, error formatting
│   └── types/                         # Shared TypeScript interfaces & DTOs
├── tests/                             # Unit & integration tests (Vitest)
├── .env.example
├── next.config.ts
├── tsconfig.json                      # strict: true, noUncheckedIndexedAccess: true
└── package.json
```

---

## 3. Database Architecture (TiDB)

### 3.1 Driver & Connection Management
- **Driver:** `mysql2` (`mysql2/promise`) using the MySQL wire protocol over TLS (`ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true }`), which is natively compatible with TiDB Cloud Serverless and Dedicated clusters.
- **Connection Pooling:** Conservative pool settings stored on `globalThis` in development to survive HMR without leaking connections:
  - `connectionLimit`: `5` (tunable via `DB_POOL_LIMIT`, keeping total concurrent connections well within TiDB free-tier limits).
  - `waitForConnections`: `true`, `queueLimit`: `25`, `enableKeepAlive`: `true`, `connectTimeout`: `10000`.
  - `timezone: 'Z'` (all timestamps stored and queried in UTC).

### 3.2 Query & Transaction Discipline
- **Parameterized Queries Only:** Every query uses `pool.execute(sql, params)` or `conn.execute(sql, params)` with `?` placeholders. Dynamic sorting/filtering columns are strictly mapped through TypeScript allowlists—never interpolated from user input.
- **No N+1 Queries:** List views fetch products + primary images + category names via `LEFT JOIN` or batched `WHERE product_id IN (...)` queries, never per-row queries inside loops.
- **Pagination:** All public and admin list endpoints enforce `LIMIT ? OFFSET ?` (or cursor pagination for large logs/orders) with a hard cap (e.g., max `50` items per page).
- **Transactions (`withTransaction`):** Used strictly for multi-step atomic operations:
  1. Checkout initiation + order/order_items insertion + atomic inventory reservation (`WHERE (stock_qty - reserved_qty) >= ?`) + `inventory_reservations` insert (`active`, 15-min TTL) + coupon reservation.
  2. PayU payment verification + `payment_transactions` idempotent insert + reservation commit (`reserved_qty -= qty`, `stock_qty -= qty`) + order status update + status history + email outbox enqueue.
  3. Payment failure / abandonment / TTL expiry + atomic reservation release (`reserved_qty -= qty`).
  4. Order cancellation & refund + PayU refund recording + `orders.refunded_paise` update + stock restoration (when pre-shipped) + status history + email outbox enqueue.

### 3.3 Migration Strategy
- Forward-only SQL files in `migrations/` (`0001_*.sql`, `0002_*.sql`, ...).
- A `schema_migrations` table tracks applied filenames, SHA-256 checksums, and `applied_at`.
- `scripts/migrate.ts` runs inside a lock/check, validates checksums of already-applied migrations (failing fast if a historical migration was altered), and applies pending migrations sequentially.

---

## 4. Database Schema Planning

All tables use `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`. Monetary columns store **integer minor units (paise, `BIGINT`)** or `DECIMAL(12,2)` consistently; below we standardize on **`BIGINT` (paise)** for all monetary amounts to guarantee exact arithmetic across TypeScript and SQL.

### 4.1 Identity, RBAC & Addresses
| Table | Key Columns & Types | Indexes & Constraints |
| :--- | :--- | :--- |
| `users` | `id` (BIGINT PK AI), `email` (VARCHAR(255) UNIQUE), `password_hash` (VARCHAR(255)), `full_name` (VARCHAR(120)), `phone` (VARCHAR(20)), `is_active` (TINYINT(1) DEFAULT 1), `email_verified_at` (DATETIME NULL), `created_at`, `updated_at` | `UNIQUE(email)`, `INDEX(phone)`, `INDEX(is_active)` |
| `roles` | `id` (INT PK AI), `name` (VARCHAR(50) UNIQUE — e.g. `super_admin`, `manager`, `support`), `permissions_json` (JSON), `created_at` | `UNIQUE(name)` |
| `admin_users` | `id` (BIGINT PK AI), `email` (VARCHAR(255) UNIQUE), `password_hash` (VARCHAR(255)), `full_name` (VARCHAR(120)), `role_id` (INT FK -> `roles.id`), `is_active` (TINYINT(1) DEFAULT 1), `last_login_at` (DATETIME NULL), `created_at`, `updated_at` | `UNIQUE(email)`, `FK(role_id)` |
| `password_resets` | `id` (BIGINT PK AI), `user_type` (ENUM('customer','admin')), `user_id` (BIGINT), `token_hash` (CHAR(64) UNIQUE), `expires_at` (DATETIME), `used_at` (DATETIME NULL), `created_at` | `UNIQUE(token_hash)`, `INDEX(user_type, user_id)` |
| `addresses` | `id` (BIGINT PK AI), `user_id` (BIGINT FK -> `users.id`), `full_name` (VARCHAR(120)), `phone` (VARCHAR(20)), `line1` (VARCHAR(255)), `line2` (VARCHAR(255) NULL), `city` (VARCHAR(100)), `state` (VARCHAR(100)), `postal_code` (VARCHAR(20)), `country` (CHAR(2) DEFAULT 'IN'), `is_default` (TINYINT(1) DEFAULT 0), `created_at`, `updated_at` | `INDEX(user_id, is_default)` |

### 4.2 Product Catalog & Categories
| Table | Key Columns & Types | Indexes & Constraints |
| :--- | :--- | :--- |
| `categories` | `id` (BIGINT PK AI), `parent_id` (BIGINT NULL FK -> `categories.id`), `name` (VARCHAR(120)), `slug` (VARCHAR(160) UNIQUE), `description` (TEXT NULL), `image_public_id` (VARCHAR(255) NULL), `is_visible` (TINYINT(1) DEFAULT 1), `sort_order` (INT DEFAULT 0), `seo_title` (VARCHAR(160) NULL), `seo_description` (VARCHAR(320) NULL), `created_at`, `updated_at` | `UNIQUE(slug)`, `INDEX(parent_id, is_visible, sort_order)` |
| `products` | `id` (BIGINT PK AI), `category_id` (BIGINT FK -> `categories.id`), `subcategory_id` (BIGINT NULL FK -> `categories.id`), `name` (VARCHAR(200)), `slug` (VARCHAR(220) UNIQUE), `sku` (VARCHAR(80) UNIQUE), `description` (TEXT), `selling_price_paise` (BIGINT UNSIGNED), `original_price_paise` (BIGINT UNSIGNED), `discount_label` (VARCHAR(50) NULL), `stock_qty` (INT NOT NULL DEFAULT 0), `reserved_qty` (INT UNSIGNED NOT NULL DEFAULT 0), `availability_status` (ENUM('in_stock','out_of_stock','preorder') DEFAULT 'in_stock'), `weight_grams` (INT UNSIGNED NULL), `dimensions_json` (JSON NULL — `{l,w,h,unit}`), `has_variants` (TINYINT(1) DEFAULT 0), `status` (ENUM('draft','active','inactive','archived') DEFAULT 'draft'), `seo_title` (VARCHAR(160) NULL), `seo_description` (VARCHAR(320) NULL), `created_at`, `updated_at` | `UNIQUE(slug)`, `UNIQUE(sku)`, `INDEX(status, category_id, subcategory_id)`, `INDEX(status, selling_price_paise)`, `INDEX(stock_qty, reserved_qty)` |
| `product_variants` | `id` (BIGINT PK AI), `product_id` (BIGINT FK -> `products.id` ON DELETE CASCADE), `sku` (VARCHAR(80) UNIQUE), `attributes_json` (JSON — e.g. `{"size":"M","color":"Green"}`), `selling_price_paise` (BIGINT UNSIGNED), `original_price_paise` (BIGINT UNSIGNED), `stock_qty` (INT NOT NULL DEFAULT 0), `reserved_qty` (INT UNSIGNED NOT NULL DEFAULT 0), `weight_grams` (INT UNSIGNED NULL), `is_active` (TINYINT(1) DEFAULT 1), `created_at`, `updated_at` | `UNIQUE(sku)`, `INDEX(product_id, is_active)` |
| `product_images` | `id` (BIGINT PK AI), `product_id` (BIGINT FK -> `products.id` ON DELETE CASCADE), `variant_id` (BIGINT NULL FK -> `product_variants.id` ON DELETE SET NULL), `cloudinary_public_id` (VARCHAR(255)), `alt_text` (VARCHAR(200) NULL), `width` (INT UNSIGNED NULL), `height` (INT UNSIGNED NULL), `format` (VARCHAR(20) NULL), `bytes` (INT UNSIGNED NULL), `sort_order` (INT DEFAULT 0), `is_primary` (TINYINT(1) DEFAULT 0), `created_at` | `INDEX(product_id, sort_order, is_primary)` |

### 4.3 Cart & Wishlist
| Table | Key Columns & Types | Indexes & Constraints |
| :--- | :--- | :--- |
| `carts` | `id` (BIGINT PK AI), `user_id` (BIGINT NULL UNIQUE FK -> `users.id`), `guest_token` (CHAR(64) NULL UNIQUE), `created_at`, `updated_at` | `UNIQUE(user_id)`, `UNIQUE(guest_token)` |
| `cart_items` | `id` (BIGINT PK AI), `cart_id` (BIGINT FK -> `carts.id` ON DELETE CASCADE), `product_id` (BIGINT FK -> `products.id`), `variant_id` (BIGINT NULL FK -> `product_variants.id`), `quantity` (INT UNSIGNED NOT NULL), `created_at`, `updated_at` | `UNIQUE(cart_id, product_id, variant_id)` |
| `wishlists` | `id` (BIGINT PK AI), `user_id` (BIGINT UNIQUE FK -> `users.id` ON DELETE CASCADE), `created_at` | `UNIQUE(user_id)` |
| `wishlist_items` | `id` (BIGINT PK AI), `wishlist_id` (BIGINT FK -> `wishlists.id` ON DELETE CASCADE), `product_id` (BIGINT FK -> `products.id` ON DELETE CASCADE), `created_at` | `UNIQUE(wishlist_id, product_id)` |

### 4.4 Orders, Inventory Reservations, Payments, Refunds & Audit Trail
| Table | Key Columns & Types | Indexes & Constraints |
| :--- | :--- | :--- |
| `orders` | `id` (BIGINT PK AI), `order_number` (VARCHAR(32) UNIQUE), `user_id` (BIGINT NULL FK -> `users.id`), `is_guest` (TINYINT(1) DEFAULT 0), `guest_email` (VARCHAR(255) NULL), `guest_phone` (VARCHAR(20) NULL), `guest_tracking_token_hash` (CHAR(64) NULL UNIQUE), `status` (ENUM('awaiting_payment','pending','processing','shipped','delivered','cancelled','payment_failed','needs_refund')), `payment_mode` (ENUM('online','cod_advance')), `payment_status` (ENUM('unpaid','advance_paid','paid','partially_refunded','refunded','failed')), `subtotal_paise` (BIGINT UNSIGNED), `discount_paise` (BIGINT UNSIGNED DEFAULT 0), `shipping_paise` (BIGINT UNSIGNED DEFAULT 0), `total_paise` (BIGINT UNSIGNED), `advance_required_paise` (BIGINT UNSIGNED DEFAULT 0), `advance_paid_paise` (BIGINT UNSIGNED DEFAULT 0), `remaining_cod_paise` (BIGINT UNSIGNED DEFAULT 0), `refunded_paise` (BIGINT UNSIGNED NOT NULL DEFAULT 0), `reservation_expires_at` (DATETIME NULL), `coupon_code` (VARCHAR(50) NULL), `shipping_address_json` (JSON), `tracking_carrier` (VARCHAR(100) NULL), `tracking_number` (VARCHAR(120) NULL), `tracking_url` (VARCHAR(500) NULL), `notes` (TEXT NULL), `created_at`, `updated_at` | `UNIQUE(order_number)`, `UNIQUE(guest_tracking_token_hash)`, `INDEX(user_id, created_at)`, `INDEX(guest_email, created_at)`, `INDEX(status, created_at)`, `INDEX(payment_status)`, `INDEX(reservation_expires_at)` |
| `order_items` | `id` (BIGINT PK AI), `order_id` (BIGINT FK -> `orders.id` ON DELETE CASCADE), `product_id` (BIGINT FK -> `products.id`), `variant_id` (BIGINT NULL), `product_name_snapshot` (VARCHAR(200)), `sku_snapshot` (VARCHAR(80)), `unit_price_paise` (BIGINT UNSIGNED), `quantity` (INT UNSIGNED), `line_total_paise` (BIGINT UNSIGNED) | `INDEX(order_id)`, `INDEX(product_id)` |
| `inventory_reservations` | `id` (BIGINT PK AI), `order_id` (BIGINT FK -> `orders.id` ON DELETE CASCADE), `product_id` (BIGINT FK -> `products.id`), `variant_id` (BIGINT NULL FK -> `product_variants.id`), `quantity` (INT UNSIGNED NOT NULL), `status` (ENUM('active','committed','released','expired') DEFAULT 'active'), `expires_at` (DATETIME NOT NULL), `created_at`, `updated_at` | `UNIQUE(order_id, product_id, variant_id)`, `INDEX(status, expires_at)` |
| `order_status_history` | `id` (BIGINT PK AI), `order_id` (BIGINT FK -> `orders.id` ON DELETE CASCADE), `from_status` (VARCHAR(32) NULL), `to_status` (VARCHAR(32)), `changed_by_type` (ENUM('system','customer','guest','admin')), `changed_by_id` (BIGINT NULL), `reason` (VARCHAR(500) NULL), `created_at` | `INDEX(order_id, created_at)` |
| `payments` | `id` (BIGINT PK AI), `order_id` (BIGINT FK -> `orders.id`), `gateway` (VARCHAR(30) DEFAULT 'payu'), `purpose` (ENUM('full_order','cod_advance')), `amount_paise` (BIGINT UNSIGNED), `status` (ENUM('initiated','pending','captured','failed','partially_refunded','refunded')), `txnid` (VARCHAR(64) UNIQUE), `mihpayid` (VARCHAR(64) NULL), `payment_method` (VARCHAR(50) NULL — UPI, CC, DC, NB), `created_at`, `updated_at` | `UNIQUE(txnid)`, `INDEX(order_id)`, `INDEX(mihpayid)`, `INDEX(status, purpose)` |
| `payment_transactions` | `id` (BIGINT PK AI), `payment_id` (BIGINT FK -> `payments.id`), `event_source` (ENUM('callback','webhook','verify_api','admin_override')), `idempotency_key` (VARCHAR(128) UNIQUE), `gateway_status` (VARCHAR(40)), `hash_verified` (TINYINT(1)), `raw_payload_json` (JSON), `created_at` | `UNIQUE(idempotency_key)`, `INDEX(payment_id)` |
| `refunds` | `id` (BIGINT PK AI), `order_id` (BIGINT FK -> `orders.id`), `payment_id` (BIGINT FK -> `payments.id`), `refund_token` (VARCHAR(64) UNIQUE), `type` (ENUM('full','partial')), `amount_paise` (BIGINT UNSIGNED NOT NULL), `reason` (VARCHAR(500)), `status` (ENUM('initiated','pending','processed','failed') DEFAULT 'initiated'), `gateway_refund_id` (VARCHAR(100) NULL), `initiated_by_type` (ENUM('customer','admin','system')), `initiated_by_id` (BIGINT NULL), `raw_response_json` (JSON NULL), `created_at`, `updated_at` | `UNIQUE(refund_token)`, `INDEX(order_id, status)`, `INDEX(payment_id)` |

### 4.5 Promotions, CMS & Dynamic Configuration
| Table | Key Columns & Types | Indexes & Constraints |
| :--- | :--- | :--- |
| `coupons` | `id` (BIGINT PK AI), `code` (VARCHAR(50) UNIQUE), `discount_type` (ENUM('percentage','fixed')), `discount_value` (INT UNSIGNED), `min_order_paise` (BIGINT UNSIGNED DEFAULT 0), `max_discount_paise` (BIGINT UNSIGNED NULL), `usage_limit` (INT UNSIGNED NULL), `used_count` (INT UNSIGNED DEFAULT 0), `starts_at` (DATETIME NULL), `ends_at` (DATETIME NULL), `is_active` (TINYINT(1) DEFAULT 1), `created_at`, `updated_at` | `UNIQUE(code)`, `INDEX(is_active, starts_at, ends_at)` |
| `coupon_usage` | `id` (BIGINT PK AI), `coupon_id` (BIGINT FK -> `coupons.id`), `user_id` (BIGINT NULL FK -> `users.id`), `guest_email` (VARCHAR(255) NULL), `order_id` (BIGINT FK -> `orders.id`), `created_at` | `UNIQUE(coupon_id, order_id)`, `INDEX(user_id)`, `INDEX(guest_email)` |
| `banners` | `id` (BIGINT PK AI), `heading` (VARCHAR(200)), `description` (VARCHAR(500) NULL), `button_text` (VARCHAR(60) NULL), `button_url` (VARCHAR(500) NULL), `desktop_public_id` (VARCHAR(255)), `mobile_public_id` (VARCHAR(255) NULL), `is_active` (TINYINT(1) DEFAULT 0), `sort_order` (INT DEFAULT 0), `starts_at` (DATETIME NULL), `ends_at` (DATETIME NULL), `created_at`, `updated_at` | `INDEX(is_active, sort_order, starts_at, ends_at)` |
| `shipping_settings` | `id` (INT PK), `is_enabled` (TINYINT(1)), `flat_rate_paise` (BIGINT UNSIGNED), `free_shipping_threshold_paise` (BIGINT UNSIGNED NULL), `estimated_days_text` (VARCHAR(80)), `updated_at` | Single-row config (`id = 1`) |
| `cod_settings` | `id` (INT PK), `is_enabled` (TINYINT(1)), `mandatory_advance_enabled` (TINYINT(1) DEFAULT 1), `advance_type` (ENUM('percentage','fixed')), `advance_value` (INT UNSIGNED), `min_order_paise` (BIGINT UNSIGNED DEFAULT 0), `max_order_paise` (BIGINT UNSIGNED NULL), `updated_at` | Single-row config (`id = 1`) |
| `store_settings` | `key` (VARCHAR(80) PK), `value_json` (JSON), `updated_at` | Covers Store Info, Homepage sections, Payment toggles, SEO defaults, Email sender config |

### 4.6 Messaging, Audit & Operational Metrics
| Table | Key Columns & Types | Indexes & Constraints |
| :--- | :--- | :--- |
| `email_outbox` | `id` (BIGINT PK AI), `idempotency_key` (VARCHAR(128) UNIQUE), `event_type` (VARCHAR(60)), `recipient_email` (VARCHAR(255)), `payload_json` (JSON), `status` (ENUM('pending','sent','failed_permanent')), `attempts` (TINYINT UNSIGNED DEFAULT 0), `next_retry_at` (DATETIME NULL), `last_error` (VARCHAR(500) NULL), `created_at`, `updated_at` | `UNIQUE(idempotency_key)`, `INDEX(status, next_retry_at)` |
| `email_logs` | `id` (BIGINT PK AI), `outbox_id` (BIGINT NULL), `event_type` (VARCHAR(60)), `recipient_email` (VARCHAR(255)), `provider_message_id` (VARCHAR(120) NULL), `status` (ENUM('sent','failed')), `http_status` (INT NULL), `error_message` (VARCHAR(500) NULL), `created_at` | `INDEX(created_at)`, `INDEX(status)` |
| `audit_logs` | `id` (BIGINT PK AI), `actor_type` (ENUM('admin','system')), `actor_id` (BIGINT NULL), `action` (VARCHAR(100)), `entity_type` (VARCHAR(60)), `entity_id` (VARCHAR(64)), `metadata_json` (JSON), `ip_address` (VARCHAR(45) NULL), `created_at` | `INDEX(entity_type, entity_id)`, `INDEX(created_at)` |
| `system_error_logs` | `id` (BIGINT PK AI), `category` (ENUM('db','email','cloudinary','payu','api')), `severity` (ENUM('warn','error','critical')), `message` (VARCHAR(500)), `context_json` (JSON NULL), `created_at` | `INDEX(category, created_at)` |

---

## 5. Third-Party Integration Architecture

### 5.1 Cloudinary (Image Storage & Delivery)
- **Signed Direct Upload Flow:**
  1. Admin selects file(s) in the browser. Client validates MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/avif`) and size (e.g., max `5 MB`).
  2. Client requests a short-lived signature from `POST /api/admin/cloudinary/sign` (RBAC-protected, enforces upload folder & transformation limits).
  3. Browser uploads directly to Cloudinary using the signed payload—avoiding Next.js server bandwidth/memory overhead.
  4. Server stores **only** `cloudinary_public_id` and basic metadata (`width`, `height`, `format`, `bytes`) in TiDB.
- **Asset Lifecycle & Deduplication:**
  - Editing a product/category/banner reuses existing `cloudinary_public_id` values; images are never re-uploaded on edit.
  - Permanent deletion of a product, category, or banner triggers server-side `cloudinary.uploader.destroy(public_id)` inside the cleanup path, logging any failure to `system_error_logs`.
- **Optimized Delivery:** Use a custom Next.js `<Image>` loader generating `f_auto,q_auto,w_<width>,c_limit` URLs so WebP/AVIF is served automatically without pre-generating extra eager transformations.

### 5.2 Brevo (Transactional Email Service)
- **REST API Integration:** Lightweight `fetch` wrapper against `https://api.brevo.com/v3/smtp/email` with `api-key` header (server-only).
- **Outbox & Non-Blocking Delivery:**
  - Critical flows (order confirmation, payment confirmation, COD advance confirmation, registration, password reset, status/shipping/delivery/cancellation updates) insert a row into `email_outbox` with a deterministic `idempotency_key` (e.g., `order_confirmed:${orderId}`) inside or immediately after the DB transaction.
  - An asynchronous dispatch helper attempts immediate delivery; if Brevo is temporarily unreachable (`5xx` / timeout), the order **still succeeds** and `email_outbox` schedules a bounded retry (max 3 attempts with exponential backoff).
  - Permanent `4xx` failures (invalid email, blocked sender) are marked `failed_permanent` immediately without retrying, and logged to `email_logs` and `system_error_logs`.

### 5.3 PayU (Online Payment Gateway)
- **Server-Side Request Signing:** Checkout creates a `payments` row with a unique `txnid` and computes the SHA-512 request hash on the server using `PAYU_MERCHANT_KEY` and `PAYU_MERCHANT_SALT` (never sent to the browser).
- **Verification & Reconciliation:**
  - Both `/api/payments/payu/callback` (browser POST) and `/api/payments/payu/webhook` (server-to-server) verify the reverse SHA-512 hash, check `amount` and `txnid` against the `payments` table, and call PayU's `verify_payment` API before marking any payment `captured`.
  - **Idempotency:** Each gateway event is recorded in `payment_transactions` with a unique `idempotency_key` (`${txnid}:${mihpayid}:${status}`). Duplicate callbacks/webhooks return `200 OK` without double-processing or double-decrementing stock.

---

## 6. Payment, Guest Checkout, Inventory Reservation, COD & Refund Workflows

### 6.1 Optional Guest Checkout & Secure Guest Order Tracking
- **No Forced Registration:** Customers can check out either as an authenticated user or as a guest by providing `guest_email`, `guest_phone`, and a shipping address.
- **Secure Tracking Token:** On guest checkout creation, the server generates a 256-bit cryptographically random tracking token (`crypto.randomBytes(32).toString('hex')`). Only its SHA-256 hash (`guest_tracking_token_hash`) is stored in `orders`; the raw token is returned once on the order confirmation screen and included in the Brevo confirmation email link (`/track-order?order=<order_number>&token=<raw_token>`).
- **Anti-Enumeration Lookup:** `POST /api/orders/track` requires `order_number` + either the valid `token` (verified via constant-time hash comparison) or `guest_email` + `order_number` (rate-limited, returning only non-sensitive status/tracking summary unless the signed token is presented).
- **Optional Post-Purchase Claiming:** If a guest later registers and verifies ownership of `guest_email`, past guest orders matching that verified email can be linked to their account.

### 6.2 Online Payment & COD Advance Flow

```mermaid
sequenceDiagram
    actor Customer
    participant Server as Next.js Checkout API
    participant TiDB as TiDB (Transaction)
    participant PayU as PayU Gateway
    participant Brevo as Brevo Email

    Customer->>Server: POST /api/checkout (address/guestInfo, paymentMode, couponCode)
    Server->>TiDB: Fetch cart, live product prices, available stock (stock_qty - reserved_qty), settings
    Server->>Server: Compute subtotal, discount, shipping, total, advance_required, remaining_cod (paise)
    Server->>TiDB: BEGIN -> Reserve stock (reserved_qty += qty, 15m TTL) -> Create order (awaiting_payment), payment -> COMMIT
    Server-->>Customer: Return PayU signed form payload (amount = total OR advance_required)
    Customer->>PayU: Redirect & complete payment (UPI / Card / NetBanking)
    PayU-->>Server: POST callback / webhook (txnid, mihpayid, status, hash)
    Server->>Server: Verify reverse SHA-512 hash + call PayU verify_payment API
    Server->>TiDB: BEGIN -> Check idempotency -> Commit reservation (reserved_qty -= qty, stock_qty -= qty) -> Mark payment captured -> Update order (pending) -> Enqueue email -> COMMIT
    Server->>Brevo: Send Order + Payment / COD Advance Confirmation + Guest Tracking Link
    Server-->>Customer: Redirect to Order Confirmation page
```

### 6.3 Safe Inventory Reservation & Release Mechanism
- **Available-to-Sell Formula:** `available_qty = stock_qty - reserved_qty`. All checkout and cart validations check `(stock_qty - reserved_qty) >= requested_qty`.
- **Checkout Reservation (`active`):** When an order enters `awaiting_payment`, `reserved_qty` is incremented atomically and an `inventory_reservations` row is created with `expires_at = NOW() + INTERVAL 15 MINUTE`.
- **Payment Capture (`committed`):** Upon verified PayU capture, if the reservation is `active`, `reserved_qty` and `stock_qty` are both decremented and the reservation is marked `committed`. If a late webhook arrives after the 15-minute TTL already expired, the server re-checks `(stock_qty - reserved_qty) >= qty`; if stock is available it decrements `stock_qty`, otherwise it marks the order `needs_refund` and triggers an automated refund + admin alert to prevent overselling.
- **Failed / Abandoned Payment Release (`released` / `expired`):**
  - Explicit PayU failure immediately decrements `reserved_qty` and marks the reservation `released`.
  - Abandoned checkouts whose `expires_at < NOW()` are released lazily during checkout/catalog reads and via a lightweight batched cleanup query (zero continuous polling).
  - Payment retries (`/api/payments/payu/retry`) must re-acquire an `active` reservation before issuing a new `txnid`.

### 6.4 COD with Mandatory Advance Rules
- Admin configures `cod_settings` in the dashboard:
  - `is_enabled` (boolean), `mandatory_advance_enabled` (boolean)
  - `advance_type`: `'percentage'` or `'fixed'`
  - `advance_value`: integer (e.g., `20` for 20% or `50000` paise for ₹500)
  - `min_order_paise`, `max_order_paise`
- **Server Calculation:**
  - `order_total_paise = subtotal_paise - discount_paise + shipping_paise`
  - If `advance_type === 'percentage'`: `advance_required_paise = Math.round((order_total_paise * advance_value) / 100)`
  - If `advance_type === 'fixed'`: `advance_required_paise = Math.min(advance_value, order_total_paise)`
  - `remaining_cod_paise = order_total_paise - advance_required_paise`

### 6.5 Cancellation & Refund Workflows (Online & COD Advance)
- **Pre-Shipment Cancellation:** Customers (via authenticated account or signed guest tracking link) or Admins can cancel orders in `awaiting_payment`, `pending`, or `processing` (before `shipped`). Inside `withTransaction()`, `stock_qty` (if committed) or `reserved_qty` (if active) is restored, `orders.status` becomes `cancelled`, and `order_status_history` is recorded.
- **PayU Refund Execution (Full & Partial):**
  - Server generates a unique `refund_token` (`refunds` table) and calls PayU's `cancel_refund_transaction` API (`mihpayid`, `refund_token`, `amount` in INR) where supported by the merchant account.
  - **Full Online Payments:** Refundable up to `total_paise - refunded_paise`. Supports both full and partial refunds (e.g., partial item return or shipping adjustment).
  - **COD Advance Payments:** Refundable amount is strictly capped at `advance_paid_paise - refunded_paise` (the uncollected `remaining_cod_paise` is never refunded). Supports full advance refund (e.g., pre-shipment cancellation) or partial advance refund (e.g., if a configurable cancellation deduction applies).
  - **State & Audit:** On gateway confirmation, `refunds.status` updates to `processed`, `orders.refunded_paise` increments, `orders.payment_status` transitions to `partially_refunded` or `refunded`, an immutable `audit_logs` entry is written, and Brevo sends a refund confirmation email.

### 6.6 Admin Analytics Financial Definitions (No Double-Counting)
To prevent double-counting from repeated PayU callbacks/webhooks or multi-event `payment_transactions` logs, all financial analytics aggregate strictly from deduplicated `orders`, `payments` (unique `txnid`), and `refunds` (unique `refund_token`):
- **Gross Sales:** `SUM(total_paise)` from `orders` where `status NOT IN ('awaiting_payment', 'payment_failed', 'cancelled', 'needs_refund')`.
- **Successful Online Collections:** `SUM(amount_paise)` from `payments` where `purpose = 'full_order' AND status IN ('captured','partially_refunded','refunded')`.
- **COD Advance Collections:** `SUM(amount_paise)` from `payments` where `purpose = 'cod_advance' AND status IN ('captured','partially_refunded','refunded')`.
- **Outstanding COD Amounts:** `SUM(remaining_cod_paise)` from `orders` where `payment_mode = 'cod_advance' AND status IN ('pending','processing','shipped') AND payment_status = 'advance_paid'`.
- **Delivered COD Collections:** `SUM(remaining_cod_paise)` from `orders` where `payment_mode = 'cod_advance' AND status = 'delivered' AND payment_status = 'paid'`.
- **Refunds:** `SUM(amount_paise)` from `refunds` where `status = 'processed'` (broken down by `payments.purpose` into Online Refunds vs COD Advance Refunds).
- **Net Revenue:** `(Successful Online Collections + COD Advance Collections + Delivered COD Collections) - Processed Refunds`.

---

## 7. Free-Tier Resource Optimization Strategy

| Resource | Optimization Strategy |
| :--- | :--- |
| **TiDB Serverless** | Conservative pool (`connectionLimit: 5`), composite indexes on all filter/sort columns, zero `SELECT *` on wide tables, batched `IN` queries, pagination capped at 50 rows, and `unstable_cache` / `revalidateTag` on public catalog, categories, banners, and store settings (invalidated on admin write). Dashboard analytics use single-pass SQL `SUM(CASE WHEN ...)` aggregates cached briefly with tag invalidation on order/payment changes. |
| **Cloudinary** | Direct browser-to-Cloudinary signed uploads (zero server proxy), `f_auto,q_auto` responsive URLs (no redundant eager transformations), strict file size/type limits, `public_id` reuse on edits, and automated `destroy()` on permanent asset removal to prevent storage creep. |
| **Brevo** | Strictly transactional emails (no marketing blasts), `email_outbox` idempotency keys preventing duplicate sends, immediate halt on `4xx` permanent errors, and bounded retries on `5xx`. |
| **Application & Monitoring** | Server Components by default, minimal client JS, no background polling of external APIs. Admin operational health dashboard queries local `system_error_logs` and `email_logs` tables directly. |

---

## 8. Security Strategy

1. **Authentication & Sessions:**
   - Separate customer (`users`) and admin (`admin_users`) tables and login flows.
   - Passwords hashed with **Argon2id** (via `@node-rs/argon2` or `argon2`, with `bcrypt` fallback if native binding issues arise on Windows).
   - Sessions stored in `HTTP-only`, `Secure` (in production), `SameSite=Lax` signed cookies with server-side session/revocation support.
2. **Authorization (RBAC):**
   - Every `/api/admin/**` route and `/admin/**` Server Component verifies the admin session and checks `roles.permissions_json` independently of UI visibility.
   - Manual payment overrides (e.g., marking an unpaid online order paid) require `super_admin` permission, a mandatory reason, and write an immutable `audit_logs` entry.
3. **Input, Output & Transport Security:**
   - Strict Zod validation on every request body, query param, and route param.
   - Parameterized SQL everywhere; React auto-escaping + strict CSP/security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`).
   - Origin/CSRF validation on state-changing requests.
   - Rate limiting on auth (`/login`, `/register`, `/reset-password`), checkout, and contact endpoints.
4. **Secrets Protection:**
   - Server-only secrets (`DATABASE_URL`, `PAYU_MERCHANT_SALT`, `CLOUDINARY_API_SECRET`, `BREVO_API_KEY`, `SESSION_SECRET`) validated at startup in `src/config/env.ts` and never prefixed with `NEXT_PUBLIC_`.

---

## 9. Complete Phased Development Roadmap

Each phase ends with verification (TypeScript `tsc --noEmit`, ESLint, relevant tests, and build check) and waits for user approval before proceeding.

| Phase | Scope & Deliverables |
| :--- | :--- |
| **Phase 0 (Current)** | Environment inspection, architecture & implementation plan (`ceecart-project-architecture-plan.md`). **Await user approval.** |
| **Phase 1** | Project initialization (`Next.js` App Router, strict TS, Tailwind CSS, Lucide React, Zod, `mysql2`), folder structure, `env.ts`, security headers, `/api/health`. |
| **Phase 2** | TiDB connection pool (`lib/db/pool.ts`), transaction helper, SQL migrations (`0001`–`0006`), `scripts/migrate.ts`, validation of all tables & indexes. |
| **Phase 3** | Authentication & security infrastructure: Argon2id hashing, customer & admin sessions, RBAC guards, rate limiting, CSRF protection, `seed-admin.ts`. |
| **Phase 4** | **Customer-Facing Storefront** *(Blocked until user supplies website design & approves)*: Homepage, dynamic categories/subcategories, product listing/search/filter/sort, PDP, static & policy pages, responsive mobile layout. |
| **Phase 5** | Product, Category, Subcategory & Hero Banner management (Admin CRUD + validation + cache tag invalidation). |
| **Phase 6** | Complete Admin Dashboard & Analytics: deduplicated SQL metrics (gross sales, online collections, COD advance collections, outstanding/delivered COD, refunds, net revenue), best-sellers, charts, coupons, store/SEO/email/security settings, operational error logs. |
| **Phase 7** | Cart (guest + authenticated merge), Wishlist, Guest & Authenticated Checkout calculation engine, atomic inventory reservation/release, Shipping configuration. |
| **Phase 8** | PayU online payment integration: server hash signing, callback & webhook handlers, `verify_payment` reconciliation, idempotency, retries, and full/partial refund API integration. |
| **Phase 9** | COD with configurable mandatory advance payment: admin `cod_settings`, checkout breakdown, PayU advance collection, separate advance/remaining COD tracking, COD advance cancellation/refunds. |
| **Phase 10** | Cloudinary (signed uploads, responsive loader, deletion) & Brevo (transactional templates, `email_outbox`, `email_logs`, retry logic). |
| **Phase 11** | Customer Account Dashboard (profile, addresses, order history, order detail/tracking), Secure Guest Order Tracking (`/track-order`), & Admin Order/Customer/Refund Management (status history, tracking, safe cancellation/stock restore). |
| **Phase 12** | SEO & Performance: dynamic metadata, canonicals, `sitemap.ts`, `robots.ts`, JSON-LD (`Product`, `BreadcrumbList`, `Organization`), Core Web Vitals tuning. |
| **Phase 13** | Full End-to-End Testing (all 20 required business scenarios), security audit, `tsc --noEmit`, ESLint, `next build`, and production readiness sign-off. |

---

## 10. Potential Technical Risks and Solutions

| Risk | Impact | Mitigation / Solution |
| :--- | :--- | :--- |
| **TiDB Serverless Connection Exhaustion / Cold Starts** | Failed queries or latency spikes under concurrent SSR requests. | Keep `connectionLimit: 5`, reuse singleton pool, cache public reads with `revalidateTag`, and use a 10s connect timeout with clean error logging. |
| **Duplicate PayU Callbacks & Webhooks** | Double order confirmation or double stock deduction. | Enforce `UNIQUE(idempotency_key)` on `payment_transactions` and row-level locking (`SELECT ... FOR UPDATE`) inside `withTransaction()`. |
| **Stock Overselling or Stuck Reservations** | Negative inventory or phantom out-of-stock from abandoned checkouts. | Reserve via `reserved_qty` + 15-min TTL in `inventory_reservations`; commit atomically on capture, release on failure/expiry, and auto-flag `needs_refund` if a late webhook arrives after stock was claimed. |
| **Duplicate Analytics or Double Refunds** | Inflated revenue reports or duplicate PayU refund calls. | Aggregate analytics only from `orders`, `payments` (unique `txnid`), and `refunds` (unique `refund_token`)—never `payment_transactions`. Enforce `refund_token` idempotency and cap refunds at `captured - refunded_paise`. |
| **Cloudinary Free-Tier Credit Burn** | Storage or transformation quota exceeded prematurely. | Direct signed uploads, `f_auto,q_auto` only (no unnecessary eager variants), `public_id` reuse on edits, and automated `destroy()` on permanent deletes. |
| **Brevo Daily Quota / Transient Outages** | Failed order placement or lost customer emails. | Decouple email sending via `email_outbox` so order placement never blocks; deduplicate via `idempotency_key` and never retry permanent `4xx` errors. |
| **Floating-Point Rounding Mismatches with PayU** | Hash mismatch or ₹0.01 discrepancies on COD advance/discounts. | Perform all math in integer paise (`BIGINT`) and format to `.toFixed(2)` only at the final PayU payload boundary. |
