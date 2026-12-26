-- Migration 0009: Add optional Cloudinary banner image to storefront_offers

ALTER TABLE storefront_offers
  ADD COLUMN image_public_id VARCHAR(255) NULL AFTER button_url;
