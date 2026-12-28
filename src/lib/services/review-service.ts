import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { executeWrite, queryOne, queryRows } from '@/lib/db/query';

export interface PublicProductReview {
  id: number;
  reviewerName: string;
  rating: number;
  reviewText: string;
}

interface ReviewRow extends RowDataPacket {
  id: number;
  reviewer_name: string;
  rating: number;
  review_text: string;
}

interface ExistingReviewRow extends RowDataPacket {
  id: number;
}

export async function ensureProductReviewsTable(): Promise<void> {
  await executeWrite(
    `CREATE TABLE IF NOT EXISTS product_reviews (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
       product_id BIGINT UNSIGNED NOT NULL,
       reviewer_name VARCHAR(120) NOT NULL DEFAULT 'Verified Buyer',
       rating TINYINT UNSIGNED NOT NULL DEFAULT 5,
       review_text TEXT NOT NULL,
       is_active TINYINT(1) NOT NULL DEFAULT 1,
       created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
       KEY idx_product_reviews_product (product_id, is_active)
     )`,
  );
}

export async function getActiveProductReviews(
  productId: number,
): Promise<PublicProductReview[]> {
  try {
    const rows = await queryRows<ReviewRow>(
      `SELECT id, reviewer_name, rating, review_text
       FROM product_reviews
       WHERE product_id = ? AND is_active = 1
       ORDER BY id DESC
       LIMIT 10`,
      [productId],
    );
    return rows.map((r) => ({
      id: r.id,
      reviewerName: r.reviewer_name,
      rating: Math.max(1, Math.min(5, Number(r.rating) || 5)),
      reviewText: r.review_text,
    }));
  } catch {
    return [];
  }
}

export async function upsertAdminProductReview(
  productId: number,
  input: {
    reviewerName?: string | null;
    rating?: number | null;
    reviewText?: string | null;
    reviewActive?: boolean;
  },
): Promise<void> {
  await ensureProductReviewsTable();

  const existing = await queryOne<ExistingReviewRow>(
    'SELECT id FROM product_reviews WHERE product_id = ? ORDER BY id DESC LIMIT 1',
    [productId],
  );

  const cleanText = input.reviewText?.trim();
  const cleanName = input.reviewerName?.trim() || 'Verified Buyer';
  const cleanRating = Math.max(1, Math.min(5, Math.round(input.rating ?? 5)));
  const activeVal = input.reviewActive === false ? 0 : 1;

  if (cleanText && cleanText.length > 0) {
    if (existing) {
      await executeWrite(
        `UPDATE product_reviews
         SET reviewer_name = ?, rating = ?, review_text = ?, is_active = ?
         WHERE id = ?`,
        [cleanName, cleanRating, cleanText, activeVal, existing.id],
      );
    } else {
      await executeWrite(
        `INSERT INTO product_reviews (product_id, reviewer_name, rating, review_text, is_active)
         VALUES (?, ?, ?, ?, ?)`,
        [productId, cleanName, cleanRating, cleanText, activeVal],
      );
    }
    return;
  }

  if (existing && input.reviewActive !== undefined && input.reviewText === undefined) {
    await executeWrite('UPDATE product_reviews SET is_active = ? WHERE id = ?', [
      activeVal,
      existing.id,
    ]);
  }
}
