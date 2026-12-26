-- Migration 0004: Orders, Inventory Reservations, Payments & Refunds

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number VARCHAR(32) NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  is_guest TINYINT(1) NOT NULL DEFAULT 0,
  guest_email VARCHAR(255) NULL,
  guest_phone VARCHAR(20) NULL,
  guest_tracking_token_hash CHAR(64) NULL,
  status ENUM(
    'awaiting_payment',
    'pending',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'payment_failed',
    'needs_refund'
  ) NOT NULL DEFAULT 'awaiting_payment',
  payment_mode ENUM('online', 'cod_advance') NOT NULL,
  payment_status ENUM(
    'unpaid',
    'advance_paid',
    'paid',
    'partially_refunded',
    'refunded',
    'failed'
  ) NOT NULL DEFAULT 'unpaid',
  subtotal_paise BIGINT UNSIGNED NOT NULL,
  discount_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
  shipping_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
  total_paise BIGINT UNSIGNED NOT NULL,
  advance_required_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
  advance_paid_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
  remaining_cod_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
  refunded_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
  reservation_expires_at DATETIME NULL,
  coupon_code VARCHAR(50) NULL,
  shipping_address_json JSON NOT NULL,
  tracking_carrier VARCHAR(100) NULL,
  tracking_number VARCHAR(120) NULL,
  tracking_url VARCHAR(500) NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_number (order_number),
  UNIQUE KEY uq_orders_guest_token (guest_tracking_token_hash),
  KEY idx_orders_user_created (user_id, created_at),
  KEY idx_orders_guest_email (guest_email, created_at),
  KEY idx_orders_status_created (status, created_at),
  KEY idx_orders_payment_status (payment_status),
  KEY idx_orders_reservation_exp (reservation_expires_at),
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NULL,
  product_name_snapshot VARCHAR(200) NOT NULL,
  sku_snapshot VARCHAR(80) NOT NULL,
  unit_price_paise BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  line_total_paise BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_order_items_order (order_id),
  KEY idx_order_items_product (product_id),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_order_items_variant
    FOREIGN KEY (variant_id) REFERENCES product_variants (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_reservations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NULL,
  variant_key BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(variant_id, 0)) VIRTUAL,
  quantity INT UNSIGNED NOT NULL,
  status ENUM('active', 'committed', 'released', 'expired') NOT NULL DEFAULT 'active',
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_inv_res_order_item (order_id, product_id, variant_key),
  KEY idx_inv_res_expiry (status, expires_at),
  CONSTRAINT fk_inv_res_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_inv_res_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_inv_res_variant
    FOREIGN KEY (variant_id) REFERENCES product_variants (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  from_status VARCHAR(32) NULL,
  to_status VARCHAR(32) NOT NULL,
  changed_by_type ENUM('system', 'customer', 'guest', 'admin') NOT NULL,
  changed_by_id BIGINT UNSIGNED NULL,
  reason VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_order_history_order (order_id, created_at),
  CONSTRAINT fk_order_history_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  gateway VARCHAR(30) NOT NULL DEFAULT 'payu',
  purpose ENUM('full_order', 'cod_advance') NOT NULL,
  amount_paise BIGINT UNSIGNED NOT NULL,
  status ENUM(
    'initiated',
    'pending',
    'captured',
    'failed',
    'partially_refunded',
    'refunded'
  ) NOT NULL DEFAULT 'initiated',
  txnid VARCHAR(64) NOT NULL,
  mihpayid VARCHAR(64) NULL,
  payment_method VARCHAR(50) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_txnid (txnid),
  KEY idx_payments_order (order_id),
  KEY idx_payments_mihpayid (mihpayid),
  KEY idx_payments_analytics (status, purpose),
  CONSTRAINT fk_payments_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_id BIGINT UNSIGNED NOT NULL,
  event_source ENUM('callback', 'webhook', 'verify_api', 'admin_override') NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL,
  gateway_status VARCHAR(40) NOT NULL,
  hash_verified TINYINT(1) NOT NULL DEFAULT 0,
  raw_payload_json JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payment_tx_idempotency (idempotency_key),
  KEY idx_payment_tx_payment (payment_id),
  CONSTRAINT fk_payment_tx_payment
    FOREIGN KEY (payment_id) REFERENCES payments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refunds (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  refund_token VARCHAR(64) NOT NULL,
  type ENUM('full', 'partial') NOT NULL,
  amount_paise BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('initiated', 'pending', 'processed', 'failed') NOT NULL DEFAULT 'initiated',
  gateway_refund_id VARCHAR(100) NULL,
  initiated_by_type ENUM('customer', 'admin', 'system') NOT NULL,
  initiated_by_id BIGINT UNSIGNED NULL,
  raw_response_json JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_refunds_token (refund_token),
  KEY idx_refunds_order_status (order_id, status),
  KEY idx_refunds_payment (payment_id),
  CONSTRAINT fk_refunds_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_refunds_payment
    FOREIGN KEY (payment_id) REFERENCES payments (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
