import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { executeWrite, queryOne, queryRows } from '@/lib/db/query';
import { withTransaction } from '@/lib/db/transaction';
import { recordAuditLog } from '@/lib/services/audit-service';
import {
  ensureProductReviewsTable,
  upsertAdminProductReview,
} from '@/lib/services/review-service';
import {
  buildCloudinaryImageUrl,
  deleteCloudinaryAsset,
  getCloudinaryConfig,
} from '@/lib/integrations/cloudinary';

function safeAdminThumbUrl(publicId: string | null | undefined, width = 240): string | null {
  if (!publicId) return null;
  if (!getCloudinaryConfig().configured) return null;
  try {
    return buildCloudinaryImageUrl(publicId, width);
  } catch {
    return null;
  }
}
import {
  invalidateStorefrontCache,
  STOREFRONT_CACHE_TAGS,
} from '@/lib/services/storefront-cache';
import { ConflictError, NotFoundError } from '@/lib/utils/errors';
import { toPaise } from '@/lib/utils/money';

export interface AdminDashboardStats {
  totalProducts: number;
  activeProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  totalCategories: number;
  activeBanners: number;
  totalCustomers: number;
  totalOrders: number;
  pendingOrders: number;
  grossSalesPaise: number;
  collectedOnlinePaise: number;
  codAdvancePaise: number;
  remainingCodPaise: number;
  recentOrders: Array<{
    id: number;
    orderNumber: string;
    orderStatus: string;
    paymentMethod: string;
    paymentStatus: string;
    totalPaise: number;
    createdAt: string;
  }>;
}

interface StatsRow extends RowDataPacket {
  total_products: number;
  active_products: number;
  low_stock_products: number;
  out_of_stock_products: number;
}

interface CountRow extends RowDataPacket {
  cnt: number;
}

interface OrderStatsRow extends RowDataPacket {
  total_orders: number;
  pending_orders: number;
  gross_sales: string | number | null;
  collected_online: string | number | null;
  cod_advance: string | number | null;
  remaining_cod: string | number | null;
}

interface RecentOrderRow extends RowDataPacket {
  id: number;
  order_number: string;
  order_status: string;
  payment_method: string;
  payment_status: string;
  total_amount: string | number;
  created_at: Date;
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const [prodStats, catCount, bannerCount, userCount, orderStats, recentOrders] =
    await Promise.all([
      queryOne<StatsRow>(
        `SELECT COUNT(*) AS total_products,
                SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_products,
                SUM(CASE WHEN is_active = 1 AND stock > 0 AND stock <= low_stock_threshold THEN 1 ELSE 0 END) AS low_stock_products,
                SUM(CASE WHEN is_active = 1 AND stock <= 0 THEN 1 ELSE 0 END) AS out_of_stock_products
         FROM products
         WHERE deleted_at IS NULL`,
      ),
      queryOne<CountRow>(
        'SELECT COUNT(*) AS cnt FROM categories WHERE deleted_at IS NULL',
      ),
      queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM banners WHERE is_active = 1'),
      queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM users WHERE deleted_at IS NULL'),
      queryOne<OrderStatsRow>(
        `SELECT COUNT(*) AS total_orders,
                SUM(CASE WHEN order_status IN ('pending_payment', 'confirmed', 'processing') THEN 1 ELSE 0 END) AS pending_orders,
                COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS gross_sales,
                COALESCE(SUM(CASE WHEN payment_method = 'payu_prepaid' AND payment_status = 'paid' THEN total_amount ELSE 0 END), 0) AS collected_online,
                COALESCE(SUM(CASE WHEN payment_method IN ('cod', 'cod_advance') AND payment_status IN ('advance_paid','paid') THEN cod_advance_amount ELSE 0 END), 0) AS cod_advance,
                COALESCE(SUM(CASE WHEN payment_method IN ('cod', 'cod_advance') AND order_status NOT IN ('cancelled','delivered') THEN remaining_cod_amount ELSE 0 END), 0) AS remaining_cod
         FROM orders`,
      ),
      queryRows<RecentOrderRow>(
        `SELECT id, order_number, order_status, payment_method, payment_status, total_amount, created_at
         FROM orders
         ORDER BY created_at DESC
         LIMIT 8`,
      ),
    ]);

  return {
    totalProducts: Number(prodStats?.total_products ?? 0),
    activeProducts: Number(prodStats?.active_products ?? 0),
    lowStockProducts: Number(prodStats?.low_stock_products ?? 0),
    outOfStockProducts: Number(prodStats?.out_of_stock_products ?? 0),
    totalCategories: Number(catCount?.cnt ?? 0),
    activeBanners: Number(bannerCount?.cnt ?? 0),
    totalCustomers: Number(userCount?.cnt ?? 0),
    totalOrders: Number(orderStats?.total_orders ?? 0),
    pendingOrders: Number(orderStats?.pending_orders ?? 0),
    grossSalesPaise: toPaise(Number(orderStats?.gross_sales ?? 0)),
    collectedOnlinePaise: toPaise(Number(orderStats?.collected_online ?? 0)),
    codAdvancePaise: toPaise(Number(orderStats?.cod_advance ?? 0)),
    remainingCodPaise: toPaise(Number(orderStats?.remaining_cod ?? 0)),
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      orderStatus: o.order_status,
      paymentMethod: o.payment_method,
      paymentStatus: o.payment_status,
      totalPaise: toPaise(Number(o.total_amount)),
      createdAt: o.created_at.toISOString(),
    })),
  };
}

export interface AdminCategoryRow extends RowDataPacket {
  id: number;
  parent_id: number | null;
  parent_name: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_public_id: string | null;
  image_url: string | null;
  display_order: number;
  is_active: number;
}

export async function listAdminCategories(): Promise<AdminCategoryRow[]> {
  const rows = await queryRows<AdminCategoryRow>(
    `SELECT c.id, c.parent_id, p.name AS parent_name, c.name, c.slug, c.description,
            c.image_public_id, c.image_url, c.display_order, c.is_active
     FROM categories c
     LEFT JOIN categories p ON p.id = c.parent_id AND p.deleted_at IS NULL
     WHERE c.deleted_at IS NULL
     ORDER BY COALESCE(c.parent_id, c.id) ASC, c.parent_id IS NOT NULL ASC, c.display_order ASC, c.name ASC`,
  );
  return rows.map((r) => ({
    ...r,
    image_url: safeAdminThumbUrl(r.image_public_id, 200) ?? r.image_url,
  }));
}

export async function createAdminCategory(
  adminId: number,
  input: {
    parentId?: number | null;
    name: string;
    slug: string;
    description?: string | null;
    imagePublicId?: string | null;
    displayOrder: number;
    isActive: boolean;
  },
): Promise<number> {
  const activeSlugConflict = await queryOne<CountRow>(
    'SELECT COUNT(*) AS cnt FROM categories WHERE slug = ? AND deleted_at IS NULL',
    [input.slug],
  );
  if ((activeSlugConflict?.cnt ?? 0) > 0) {
    throw new ConflictError('A category with this slug already exists');
  }

  // Free slug held by previously soft-deleted categories
  await executeWrite(
    `UPDATE categories
     SET slug = CONCAT(LEFT(slug, 120), '__del_', id)
     WHERE slug = ? AND deleted_at IS NOT NULL`,
    [input.slug],
  );

  const res = await executeWrite(
    `INSERT INTO categories (parent_id, name, slug, description, image_public_id, display_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.parentId ?? null,
      input.name,
      input.slug,
      input.description ?? null,
      input.imagePublicId ?? null,
      input.displayOrder,
      input.isActive ? 1 : 0,
    ],
  );

  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'category_created',
    entityType: 'category',
    entityId: String(res.insertId),
    metadata: { name: input.name, slug: input.slug },
  });
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.categories);
  return res.insertId;
}

export async function updateAdminCategory(
  adminId: number,
  id: number,
  input: {
    parentId?: number | null;
    name?: string;
    slug?: string;
    description?: string | null;
    imagePublicId?: string | null;
    displayOrder?: number;
    isActive?: boolean;
  },
): Promise<void> {
  if (input.slug) {
    const conflict = await queryOne<CountRow>(
      'SELECT COUNT(*) AS cnt FROM categories WHERE slug = ? AND id != ? AND deleted_at IS NULL',
      [input.slug, id],
    );
    if ((conflict?.cnt ?? 0) > 0) {
      throw new ConflictError('Another category already uses this slug');
    }
  }

  const fields: string[] = [];
  const params: Array<string | number | null> = [];
  if (input.parentId !== undefined) {
    fields.push('parent_id = ?');
    params.push(input.parentId === id ? null : input.parentId);
  }
  if (input.name !== undefined) {
    fields.push('name = ?');
    params.push(input.name);
  }
  if (input.slug !== undefined) {
    fields.push('slug = ?');
    params.push(input.slug);
  }
  if (input.description !== undefined) {
    fields.push('description = ?');
    params.push(input.description?.trim() || null);
  }
  if (input.imagePublicId !== undefined) {
    fields.push('image_public_id = ?');
    params.push(input.imagePublicId?.trim() || null);
  }
  if (input.displayOrder !== undefined) {
    fields.push('display_order = ?');
    params.push(input.displayOrder);
  }
  if (input.isActive !== undefined) {
    fields.push('is_active = ?');
    params.push(input.isActive ? 1 : 0);
  }
  if (fields.length === 0) return;

  params.push(id);
  const res = await executeWrite(
    `UPDATE categories SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
    params,
  );
  if (res.affectedRows === 0) throw new NotFoundError('Category not found');

  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'category_updated',
    entityType: 'category',
    entityId: String(id),
    metadata: input,
  });
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.categories);
}

export async function deleteAdminCategory(adminId: number, id: number): Promise<void> {
  await executeWrite('UPDATE categories SET parent_id = NULL WHERE parent_id = ?', [id]);
  const res = await executeWrite(
    `UPDATE categories
     SET deleted_at = UTC_TIMESTAMP(),
         is_active = 0,
         slug = CONCAT(LEFT(slug, 120), '__del_', id)
     WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  if (res.affectedRows === 0) throw new NotFoundError('Category not found');

  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'category_deleted',
    entityType: 'category',
    entityId: String(id),
  });
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.categories);
}

export interface AdminProductRow extends RowDataPacket {
  id: number;
  category_id: number;
  subcategory_id: number | null;
  category_name: string;
  subcategory_name: string | null;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  price: string | number;
  mrp: string | number;
  stock: number;
  weight_grams: number | null;
  meta_title: string | null;
  meta_description: string | null;
  is_active: number;
  primary_public_id: string | null;
  primary_image_url?: string | null;
  review_reviewer_name: string | null;
  review_rating: number | null;
  review_text: string | null;
  review_is_active: number | null;
}

export async function listAdminProducts(): Promise<AdminProductRow[]> {
  await ensureProductReviewsTable();
  const rows = await queryRows<AdminProductRow>(
    `SELECT p.id, p.category_id, p.subcategory_id, c.name AS category_name,
            sc.name AS subcategory_name, p.name, p.slug, p.sku,
            p.description, p.price, p.mrp, p.stock, p.weight_grams,
            p.meta_title, p.meta_description, p.is_active,
            (
              SELECT pi.public_id
              FROM product_images pi
              WHERE pi.product_id = p.id
              ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
              LIMIT 1
            ) AS primary_public_id,
            pr.reviewer_name AS review_reviewer_name,
            pr.rating AS review_rating,
            pr.review_text AS review_text,
            pr.is_active AS review_is_active
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN categories sc ON sc.id = p.subcategory_id AND sc.deleted_at IS NULL
     LEFT JOIN product_reviews pr ON pr.product_id = p.id
     WHERE p.deleted_at IS NULL
     ORDER BY p.id DESC
     LIMIT 100`,
  );
  return rows.map((r) => ({
    ...r,
    primary_image_url: safeAdminThumbUrl(r.primary_public_id, 200),
  }));
}

export async function createAdminProduct(
  adminId: number,
  input: {
    categoryId: number;
    subcategoryId?: number | null;
    name: string;
    slug: string;
    sku?: string;
    description: string;
    priceRupees: number;
    mrpRupees: number;
    stock: number;
    weightGrams?: number | null;
    metaTitle?: string | null;
    metaDescription?: string | null;
    imagePublicId?: string | null;
    isActive: boolean;
    reviewerName?: string | null;
    reviewRating?: number | null;
    reviewText?: string | null;
    reviewActive?: boolean;
  },
): Promise<number> {
  const prefix =
    input.name
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'ITEM';

  let finalSku = input.sku?.trim().toUpperCase() ?? '';
  if (!finalSku) {
    finalSku = `CC-${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  } else {
    const dup = await queryOne<CountRow>(
      'SELECT COUNT(*) AS cnt FROM products WHERE sku = ? AND deleted_at IS NULL',
      [finalSku],
    );
    if ((dup?.cnt ?? 0) > 0) {
      throw new ConflictError('A product with this SKU already exists');
    }
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const dup = await queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM products WHERE sku = ?', [
      finalSku,
    ]);
    if ((dup?.cnt ?? 0) === 0) break;
    finalSku = `CC-${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }

  const slugDup = await queryOne<CountRow>(
    'SELECT COUNT(*) AS cnt FROM products WHERE slug = ? AND deleted_at IS NULL',
    [input.slug],
  );
  if ((slugDup?.cnt ?? 0) > 0) {
    throw new ConflictError('A product with this slug already exists');
  }

  const createdId = await withTransaction(async (tx) => {
    // Free slug/sku if held by a previously soft-deleted product
    await executeWrite(
      `UPDATE products
       SET slug = CONCAT(LEFT(slug, 180), '__del_', id)
       WHERE slug = ? AND deleted_at IS NOT NULL`,
      [input.slug],
      tx,
    );
    await executeWrite(
      `UPDATE products
       SET sku = CONCAT(LEFT(sku, 55), '__DEL_', id)
       WHERE sku = ? AND deleted_at IS NOT NULL`,
      [finalSku],
      tx,
    );

    const res = await executeWrite(
      `INSERT INTO products (category_id, subcategory_id, name, slug, sku, description, price, mrp, stock, weight_grams, meta_title, meta_description, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.categoryId,
        input.subcategoryId ?? null,
        input.name,
        input.slug,
        finalSku,
        input.description,
        input.priceRupees,
        input.mrpRupees,
        input.stock,
        input.weightGrams ?? null,
        input.metaTitle ?? null,
        input.metaDescription ?? null,
        input.isActive ? 1 : 0,
      ],
      tx,
    );

    if (input.imagePublicId) {
      const imageUrl = safeAdminThumbUrl(input.imagePublicId, 900) ?? '';
      await executeWrite(
        `INSERT INTO product_images (product_id, url, public_id, alt_text, display_order, is_primary)
         VALUES (?, ?, ?, ?, 0, 1)`,
        [res.insertId, imageUrl, input.imagePublicId, input.name],
        tx,
      );
    }

    await recordAuditLog({
      actorType: 'admin',
      actorId: adminId,
      action: 'product_created',
      entityType: 'product',
      entityId: String(res.insertId),
      metadata: { sku: finalSku },
    });
    invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.products);
    invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.categories);
    return res.insertId;
  });

  if (input.reviewText?.trim()) {
    await upsertAdminProductReview(createdId, {
      reviewerName: input.reviewerName,
      rating: input.reviewRating,
      reviewText: input.reviewText,
      reviewActive: input.reviewActive,
    }).catch(() => {});
  }

  return createdId;
}

export async function updateAdminProduct(
  adminId: number,
  id: number,
  input: {
    categoryId?: number;
    subcategoryId?: number | null;
    name?: string;
    slug?: string;
    sku?: string;
    description?: string;
    isActive?: boolean;
    stock?: number;
    priceRupees?: number;
    mrpRupees?: number;
    weightGrams?: number | null;
    metaTitle?: string | null;
    metaDescription?: string | null;
    imagePublicId?: string | null;
    reviewerName?: string | null;
    reviewRating?: number | null;
    reviewText?: string | null;
    reviewActive?: boolean;
  },
): Promise<void> {
  const fields: string[] = [];
  const params: Array<string | number | null> = [];
  if (typeof input.categoryId === 'number') {
    fields.push('category_id = ?');
    params.push(input.categoryId);
  }
  if (input.subcategoryId !== undefined) {
    fields.push('subcategory_id = ?');
    params.push(input.subcategoryId);
  }
  if (input.name !== undefined) {
    fields.push('name = ?');
    params.push(input.name);
  }
  if (input.slug !== undefined) {
    fields.push('slug = ?');
    params.push(input.slug);
  }
  if (input.sku !== undefined) {
    fields.push('sku = ?');
    params.push(input.sku);
  }
  if (input.description !== undefined) {
    fields.push('description = ?');
    params.push(input.description);
  }
  if (typeof input.isActive === 'boolean') {
    fields.push('is_active = ?');
    params.push(input.isActive ? 1 : 0);
  }
  if (typeof input.stock === 'number') {
    fields.push('stock = ?');
    params.push(input.stock);
  }
  if (typeof input.priceRupees === 'number') {
    fields.push('price = ?');
    params.push(input.priceRupees);
  }
  if (typeof input.mrpRupees === 'number') {
    fields.push('mrp = ?');
    params.push(input.mrpRupees);
  }
  if (input.weightGrams !== undefined) {
    fields.push('weight_grams = ?');
    params.push(input.weightGrams);
  }
  if (input.metaTitle !== undefined) {
    fields.push('meta_title = ?');
    params.push(input.metaTitle?.trim() || null);
  }
  if (input.metaDescription !== undefined) {
    fields.push('meta_description = ?');
    params.push(input.metaDescription?.trim() || null);
  }

  if (fields.length > 0) {
    params.push(id);
    const res = await executeWrite(
      `UPDATE products SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
      params,
    );
    if (res.affectedRows === 0) throw new NotFoundError('Product not found');
  }

  if (input.imagePublicId !== undefined) {
    const cleanImg = input.imagePublicId?.trim() || null;
    const existingImg = await queryOne<CountRow>(
      'SELECT id AS cnt FROM product_images WHERE product_id = ? AND is_primary = 1 LIMIT 1',
      [id],
    );
    if (cleanImg) {
      const imageUrl = safeAdminThumbUrl(cleanImg, 900) ?? '';
      if (existingImg) {
        await executeWrite('UPDATE product_images SET url = ?, public_id = ? WHERE id = ?', [
          imageUrl,
          cleanImg,
          existingImg.cnt,
        ]);
      } else {
        await executeWrite(
          `INSERT INTO product_images (product_id, url, public_id, alt_text, display_order, is_primary)
           VALUES (?, ?, ?, ?, 0, 1)`,
          [id, imageUrl, cleanImg, input.name ?? 'Product image'],
        );
      }
    } else if (existingImg) {
      await executeWrite('DELETE FROM product_images WHERE id = ?', [existingImg.cnt]);
    }
  }

  if (
    input.reviewText !== undefined ||
    input.reviewActive !== undefined ||
    input.reviewerName !== undefined ||
    input.reviewRating !== undefined
  ) {
    await upsertAdminProductReview(id, {
      reviewerName: input.reviewerName,
      rating: input.reviewRating,
      reviewText: input.reviewText,
      reviewActive: input.reviewActive,
    });
  }

  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'product_updated',
    entityType: 'product',
    entityId: String(id),
    metadata: input,
  });
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.products);
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.categories);
}

export async function deleteAdminProduct(adminId: number, id: number): Promise<void> {
  const res = await executeWrite(
    `UPDATE products
     SET deleted_at = UTC_TIMESTAMP(),
         is_active = 0,
         slug = CONCAT(LEFT(slug, 180), '__del_', id),
         sku = CONCAT(LEFT(sku, 55), '__DEL_', id)
     WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  if (res.affectedRows === 0) throw new NotFoundError('Product not found');

  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'product_deleted',
    entityType: 'product',
    entityId: String(id),
  });
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.products);
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.categories);
}

export interface AdminBannerRow extends RowDataPacket {
  id: number;
  heading: string;
  description: string | null;
  button_text: string | null;
  button_url: string | null;
  desktop_public_id: string;
  image_url?: string | null;
  is_active: number;
  sort_order: number;
}

export async function listAdminBanners(): Promise<AdminBannerRow[]> {
  const rows = await queryRows<AdminBannerRow>(
    `SELECT id, heading, description, button_text, button_url, desktop_public_id, is_active, sort_order
     FROM banners
     ORDER BY sort_order ASC, id DESC`,
  );
  return rows.map((r) => ({
    ...r,
    image_url: safeAdminThumbUrl(r.desktop_public_id, 320),
  }));
}

export async function createAdminBanner(
  adminId: number,
  input: {
    heading?: string | null;
    description?: string | null;
    buttonText?: string | null;
    buttonUrl?: string | null;
    desktopPublicId: string;
    sortOrder: number;
    isActive: boolean;
  },
): Promise<number> {
  const res = await executeWrite(
    `INSERT INTO banners (heading, description, button_text, button_url, desktop_public_id, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.heading?.trim() ?? '',
      input.description?.trim() || null,
      input.buttonText?.trim() || null,
      input.buttonUrl?.trim() || null,
      input.desktopPublicId,
      input.sortOrder,
      input.isActive ? 1 : 0,
    ],
  );

  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'banner_created',
    entityType: 'banner',
    entityId: String(res.insertId),
  });
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.banners);
  return res.insertId;
}

export async function updateAdminBanner(
  adminId: number,
  id: number,
  input: {
    heading?: string | null;
    description?: string | null;
    buttonText?: string | null;
    buttonUrl?: string | null;
    desktopPublicId?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
): Promise<void> {
  const fields: string[] = [];
  const params: Array<string | number | null> = [];

  if (input.heading !== undefined) {
    fields.push('heading = ?');
    params.push(input.heading?.trim() ?? '');
  }
  if (input.description !== undefined) {
    fields.push('description = ?');
    params.push(input.description?.trim() || null);
  }
  if (input.buttonText !== undefined) {
    fields.push('button_text = ?');
    params.push(input.buttonText?.trim() || null);
  }
  if (input.buttonUrl !== undefined) {
    fields.push('button_url = ?');
    params.push(input.buttonUrl?.trim() || null);
  }
  if (input.desktopPublicId !== undefined) {
    fields.push('desktop_public_id = ?');
    params.push(input.desktopPublicId);
  }
  if (input.sortOrder !== undefined) {
    fields.push('sort_order = ?');
    params.push(input.sortOrder);
  }
  if (input.isActive !== undefined) {
    fields.push('is_active = ?');
    params.push(input.isActive ? 1 : 0);
  }

  if (fields.length === 0) return;

  params.push(id);
  const res = await executeWrite(`UPDATE banners SET ${fields.join(', ')} WHERE id = ?`, params);
  if (res.affectedRows === 0) throw new NotFoundError('Banner not found');
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.banners);
  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'banner_updated',
    entityType: 'banner',
    entityId: String(id),
    metadata: input,
  });
}

export async function deleteAdminBanner(adminId: number, id: number): Promise<void> {
  const existing = await queryOne<AdminBannerRow>(
    'SELECT id, desktop_public_id FROM banners WHERE id = ? LIMIT 1',
    [id],
  );
  if (!existing) throw new NotFoundError('Banner not found');

  await executeWrite('DELETE FROM banners WHERE id = ?', [id]);
  await deleteCloudinaryAsset(existing.desktop_public_id);
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.banners);
  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'banner_deleted',
    entityType: 'banner',
    entityId: String(id),
  });
}

export interface AdminOfferRow extends RowDataPacket {
  id: number;
  tag: string;
  heading: string;
  description: string;
  button_text: string;
  button_url: string;
  image_public_id: string | null;
  image_url?: string | null;
  variant: 'default' | 'accent' | 'deep';
  is_active: number;
  sort_order: number;
}

export interface AdminFaqRow extends RowDataPacket {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
  is_default_open: number;
  is_active: number;
}

export async function listAdminContent(): Promise<{
  offers: AdminOfferRow[];
  faqs: AdminFaqRow[];
}> {
  const [offers, faqs] = await Promise.all([
    queryRows<AdminOfferRow>(
      `SELECT id, tag, heading, description, button_text, button_url, image_public_id, variant, is_active, sort_order
       FROM storefront_offers
       ORDER BY sort_order ASC, id DESC`,
    ),
    queryRows<AdminFaqRow>(
      `SELECT id, question, answer, sort_order, is_default_open, is_active
       FROM faqs
       ORDER BY sort_order ASC, id ASC`,
    ),
  ]);
  return {
    offers: offers.map((o) => ({
      ...o,
      image_url: safeAdminThumbUrl(o.image_public_id, 300),
    })),
    faqs,
  };
}

export async function createAdminOffer(
  adminId: number,
  input: {
    tag?: string | null;
    heading?: string | null;
    description?: string | null;
    buttonText?: string | null;
    buttonUrl?: string | null;
    imagePublicId?: string | null;
    variant: 'default' | 'accent' | 'deep';
    sortOrder: number;
    isActive: boolean;
  },
): Promise<number> {
  const res = await executeWrite(
    `INSERT INTO storefront_offers (tag, heading, description, button_text, button_url, image_public_id, variant, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.tag?.trim() ?? '',
      input.heading?.trim() ?? '',
      input.description?.trim() ?? '',
      input.buttonText?.trim() ?? '',
      input.buttonUrl?.trim() ?? '',
      input.imagePublicId?.trim() || null,
      input.variant,
      input.sortOrder,
      input.isActive ? 1 : 0,
    ],
  );
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.offers);
  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'offer_created',
    entityType: 'storefront_offer',
    entityId: String(res.insertId),
  });
  return res.insertId;
}

export async function updateAdminOffer(
  adminId: number,
  id: number,
  input: {
    tag?: string | null;
    heading?: string | null;
    description?: string | null;
    buttonText?: string | null;
    buttonUrl?: string | null;
    imagePublicId?: string | null;
    variant?: 'default' | 'accent' | 'deep';
    sortOrder?: number;
    isActive?: boolean;
  },
): Promise<void> {
  const fields: string[] = [];
  const params: Array<string | number | null> = [];

  if (input.tag !== undefined) {
    fields.push('tag = ?');
    params.push(input.tag?.trim() ?? '');
  }
  if (input.heading !== undefined) {
    fields.push('heading = ?');
    params.push(input.heading?.trim() ?? '');
  }
  if (input.description !== undefined) {
    fields.push('description = ?');
    params.push(input.description?.trim() ?? '');
  }
  if (input.buttonText !== undefined) {
    fields.push('button_text = ?');
    params.push(input.buttonText?.trim() ?? '');
  }
  if (input.buttonUrl !== undefined) {
    fields.push('button_url = ?');
    params.push(input.buttonUrl?.trim() ?? '');
  }
  if (input.imagePublicId !== undefined) {
    fields.push('image_public_id = ?');
    params.push(input.imagePublicId?.trim() || null);
  }
  if (input.variant !== undefined) {
    fields.push('variant = ?');
    params.push(input.variant);
  }
  if (input.sortOrder !== undefined) {
    fields.push('sort_order = ?');
    params.push(input.sortOrder);
  }
  if (input.isActive !== undefined) {
    fields.push('is_active = ?');
    params.push(input.isActive ? 1 : 0);
  }

  if (fields.length === 0) return;

  params.push(id);
  const res = await executeWrite(
    `UPDATE storefront_offers SET ${fields.join(', ')} WHERE id = ?`,
    params,
  );
  if (res.affectedRows === 0) throw new NotFoundError('Offer not found');
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.offers);
  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'offer_updated',
    entityType: 'storefront_offer',
    entityId: String(id),
    metadata: input,
  });
}

export async function createAdminFaq(
  adminId: number,
  input: {
    question: string;
    answer: string;
    sortOrder: number;
    isDefaultOpen: boolean;
    isActive: boolean;
  },
): Promise<number> {
  const res = await executeWrite(
    `INSERT INTO faqs (question, answer, sort_order, is_default_open, is_active)
     VALUES (?, ?, ?, ?, ?)`,
    [
      input.question,
      input.answer,
      input.sortOrder,
      input.isDefaultOpen ? 1 : 0,
      input.isActive ? 1 : 0,
    ],
  );
  invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.faqs);
  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: 'faq_created',
    entityType: 'faq',
    entityId: String(res.insertId),
  });
  return res.insertId;
}

export async function deleteAdminContentItem(
  adminId: number,
  type: 'offer' | 'faq',
  id: number,
): Promise<void> {
  if (type === 'offer') {
    const existing = await queryOne<AdminOfferRow>(
      'SELECT id, image_public_id FROM storefront_offers WHERE id = ? LIMIT 1',
      [id],
    );
    await executeWrite('DELETE FROM storefront_offers WHERE id = ?', [id]);
    if (existing?.image_public_id) {
      await deleteCloudinaryAsset(existing.image_public_id);
    }
    invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.offers);
  } else {
    await executeWrite('DELETE FROM faqs WHERE id = ?', [id]);
    invalidateStorefrontCache(STOREFRONT_CACHE_TAGS.faqs);
  }
  await recordAuditLog({
    actorType: 'admin',
    actorId: adminId,
    action: `${type}_deleted`,
    entityType: type,
    entityId: String(id),
  });
}

export interface AdminCustomerRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  is_active: number;
  email_verified_at: Date | null;
  created_at: Date;
}

export async function listAdminCustomers(): Promise<AdminCustomerRow[]> {
  return queryRows<AdminCustomerRow>(
    `SELECT id, name, email, phone, is_active, email_verified_at, created_at
     FROM users
     WHERE deleted_at IS NULL
     ORDER BY created_at DESC
     LIMIT 100`,
  );
}

export async function listAdminOrders(): Promise<RecentOrderRow[]> {
  return queryRows<RecentOrderRow>(
    `SELECT id, order_number, order_status, payment_method, payment_status, total_amount, created_at
     FROM orders
     ORDER BY created_at DESC
     LIMIT 100`,
  );
}
