-- Migration 0010: Add subcategory_id to products table

ALTER TABLE products
  ADD COLUMN subcategory_id BIGINT UNSIGNED NULL AFTER category_id;

ALTER TABLE products
  ADD KEY idx_products_subcategory (subcategory_id),
  ADD CONSTRAINT fk_products_subcategory
    FOREIGN KEY (subcategory_id) REFERENCES categories (id)
    ON DELETE SET NULL ON UPDATE CASCADE;
