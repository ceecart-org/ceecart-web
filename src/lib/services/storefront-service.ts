import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { buildPagination, queryOne, queryRows, type SqlParam } from '@/lib/db/query';
import { buildCloudinaryImageUrl, getCloudinaryConfig } from '@/lib/integrations/cloudinary';
import { toPaise } from '@/lib/utils/money';

export interface PublicBanner {
  id: number;
  heading: string;
  description: string | null;
  buttonText: string | null;
  buttonUrl: string | null;
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
  sortOrder: number;
}

export interface PublicCategory {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
}

export interface PublicOffer {
  id: number;
  tag: string;
  heading: string;
  description: string;
  buttonText: string;
  buttonUrl: string;
  imageUrl: string | null;
  variant: 'default' | 'accent' | 'deep';
}

export interface PublicFaq {
  id: number;
  question: string;
  answer: string;
  isDefaultOpen: boolean;
}

export interface PublicProductSummary {
  id: number;
  name: string;
  slug: string;
  sku: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  subcategoryId: number | null;
  subcategorySlug: string | null;
  sellingPricePaise: number;
  originalPricePaise: number;
  discountPercent: number;
  discountLabel: string | null;
  availableStock: number;
  availabilityStatus: 'in_stock' | 'out_of_stock' | 'preorder';
  hasVariants: boolean;
  primaryImageUrl: string | null;
  primaryImageAlt: string | null;
}

export interface PublicProductImage {
  id: number;
  variantId: number | null;
  url: string | null;
  altText: string | null;
  isPrimary: boolean;
}

export interface PublicProductVariant {
  id: number;
  sku: string;
  attributes: Record<string, string>;
  sellingPricePaise: number;
  originalPricePaise: number;
  availableStock: number;
  weightGrams: number | null;
}

export interface PublicProductDetail extends PublicProductSummary {
  description: string;
  subcategoryName: string | null;
  subcategorySlug: string | null;
  weightGrams: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  images: PublicProductImage[];
  variants: PublicProductVariant[];
}

export type ProductSortOption = 'default' | 'price_asc' | 'price_desc' | 'discount';

export interface ProductFilterInput {
  categorySlug?: string;
  query?: string;
  maxPricePaise?: number;
  dealsOnly?: boolean;
  sort?: ProductSortOption;
  page?: number;
  limit?: number;
}

function safeCloudinaryUrl(publicId: string | null | undefined, width?: number): string | null {
  if (!publicId) return null;
  const { configured } = getCloudinaryConfig();
  if (!configured) return null;
  try {
    return buildCloudinaryImageUrl(publicId, width);
  } catch {
    return null;
  }
}

function resolveImageUrl(
  publicId: string | null | undefined,
  fallbackUrl: string | null | undefined,
  width?: number,
): string | null {
  return safeCloudinaryUrl(publicId, width) ?? (fallbackUrl && fallbackUrl.length > 0 ? fallbackUrl : null);
}

function computeDiscountPercent(sellingPaise: number, originalPaise: number): number {
  if (originalPaise <= 0 || sellingPaise >= originalPaise) return 0;
  return Math.round(((originalPaise - sellingPaise) / originalPaise) * 100);
}

interface BannerRow extends RowDataPacket {
  id: number;
  heading: string;
  description: string | null;
  button_text: string | null;
  button_url: string | null;
  desktop_public_id: string;
  mobile_public_id: string | null;
  sort_order: number;
}

export async function getActiveBanners(): Promise<PublicBanner[]> {
  const rows = await queryRows<BannerRow>(
    `SELECT id, heading, description, button_text, button_url,
            desktop_public_id, mobile_public_id, sort_order
     FROM banners
     WHERE is_active = 1
       AND (starts_at IS NULL OR starts_at <= UTC_TIMESTAMP())
       AND (ends_at IS NULL OR ends_at >= UTC_TIMESTAMP())
     ORDER BY sort_order ASC, id ASC`,
  );

  return rows.map((r) => ({
    id: r.id,
    heading: r.heading,
    description: r.description,
    buttonText: r.button_text,
    buttonUrl: r.button_url,
    desktopImageUrl: safeCloudinaryUrl(r.desktop_public_id, 1200),
    mobileImageUrl: safeCloudinaryUrl(r.mobile_public_id ?? r.desktop_public_id, 760),
    sortOrder: r.sort_order,
  }));
}

interface CategoryRow extends RowDataPacket {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  image_public_id: string | null;
  image_url: string | null;
  product_count: number;
}

export async function getVisibleCategories(): Promise<PublicCategory[]> {
  const rows = await queryRows<CategoryRow>(
    `SELECT c.id, c.parent_id, c.name, c.slug, c.description, c.image_public_id, c.image_url,
            COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p
       ON (p.category_id = c.id OR p.subcategory_id = c.id)
      AND p.is_active = 1
      AND p.deleted_at IS NULL
     WHERE c.is_active = 1 AND c.deleted_at IS NULL
     GROUP BY c.id, c.parent_id, c.name, c.slug, c.description, c.image_public_id, c.image_url, c.display_order
     ORDER BY c.display_order ASC, c.name ASC`,
  );

  return rows.map((r) => ({
    id: r.id,
    parentId: r.parent_id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    imageUrl: resolveImageUrl(r.image_public_id, r.image_url, 400),
    productCount: Number(r.product_count) || 0,
  }));
}

export async function getCategoryBySlug(slug: string): Promise<PublicCategory | null> {
  const row = await queryOne<CategoryRow>(
    `SELECT c.id, c.parent_id, c.name, c.slug, c.description, c.image_public_id, c.image_url,
            COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p
       ON (p.category_id = c.id OR p.subcategory_id = c.id)
      AND p.is_active = 1
      AND p.deleted_at IS NULL
     WHERE c.slug = ? AND c.is_active = 1 AND c.deleted_at IS NULL
     GROUP BY c.id, c.parent_id, c.name, c.slug, c.description, c.image_public_id, c.image_url`,
    [slug],
  );
  if (!row) return null;
  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    imageUrl: resolveImageUrl(row.image_public_id, row.image_url, 400),
    productCount: Number(row.product_count) || 0,
  };
}

interface OfferRow extends RowDataPacket {
  id: number;
  tag: string;
  heading: string;
  description: string;
  button_text: string;
  button_url: string;
  image_public_id: string | null;
  variant: 'default' | 'accent' | 'deep';
}

export async function getActiveOffers(): Promise<PublicOffer[]> {
  const rows = await queryRows<OfferRow>(
    `SELECT id, tag, heading, description, button_text, button_url, image_public_id, variant
     FROM storefront_offers
     WHERE is_active = 1
       AND (starts_at IS NULL OR starts_at <= UTC_TIMESTAMP())
       AND (ends_at IS NULL OR ends_at >= UTC_TIMESTAMP())
     ORDER BY sort_order ASC, id ASC`,
  );

  return rows.map((r) => ({
    id: r.id,
    tag: r.tag,
    heading: r.heading,
    description: r.description,
    buttonText: r.button_text,
    buttonUrl: r.button_url,
    imageUrl: safeCloudinaryUrl(r.image_public_id, 800),
    variant: r.variant,
  }));
}

interface FaqRow extends RowDataPacket {
  id: number;
  question: string;
  answer: string;
  is_default_open: number;
}

export async function getActiveFaqs(): Promise<PublicFaq[]> {
  const rows = await queryRows<FaqRow>(
    `SELECT id, question, answer, is_default_open
     FROM faqs
     WHERE is_active = 1
     ORDER BY sort_order ASC, id ASC`,
  );

  return rows.map((r) => ({
    id: r.id,
    question: r.question,
    answer: r.answer,
    isDefaultOpen: r.is_default_open === 1,
  }));
}

interface ProductSummaryRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  sku: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  subcategory_id: number | null;
  subcategory_slug: string | null;
  price: string | number;
  mrp: string | number;
  stock: number;
  has_variants: number;
  primary_public_id: string | null;
  primary_url: string | null;
  primary_alt_text: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapProductSummary(r: ProductSummaryRow): PublicProductSummary {
  const selling = toPaise(Number(r.price));
  const original = toPaise(Number(r.mrp));
  const availableStock = Math.max(0, Number(r.stock));
  const discountPercent = computeDiscountPercent(selling, original);
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    sku: r.sku,
    categoryId: r.category_id,
    categoryName: r.category_name,
    categorySlug: r.category_slug,
    subcategoryId: r.subcategory_id ?? null,
    subcategorySlug: r.subcategory_slug ?? null,
    sellingPricePaise: selling,
    originalPricePaise: original,
    discountPercent,
    discountLabel: discountPercent > 0 ? `${discountPercent}% OFF` : null,
    availableStock,
    availabilityStatus: availableStock > 0 ? 'in_stock' : 'out_of_stock',
    hasVariants: r.has_variants === 1,
    primaryImageUrl: resolveImageUrl(r.primary_public_id, r.primary_url, 500),
    primaryImageAlt: r.primary_alt_text,
  };
}

export async function listPublicProducts(filters: ProductFilterInput = {}): Promise<{
  items: PublicProductSummary[];
  total: number;
  page: number;
  limit: number;
}> {
  const { page, limit, offset } = buildPagination(filters.page, filters.limit);
  const whereClauses: string[] = [
    'p.is_active = 1',
    'p.deleted_at IS NULL',
    'c.is_active = 1',
    'c.deleted_at IS NULL',
  ];
  const params: SqlParam[] = [];

  if (filters.categorySlug) {
    whereClauses.push('(c.slug = ? OR sc.slug = ?)');
    params.push(filters.categorySlug, filters.categorySlug);
  }

  if (filters.query && filters.query.trim().length > 0) {
    const q = `%${filters.query.trim()}%`;
    whereClauses.push('(p.name LIKE ? OR p.sku LIKE ? OR c.name LIKE ?)');
    params.push(q, q, q);
  }

  if (typeof filters.maxPricePaise === 'number' && filters.maxPricePaise > 0) {
    whereClauses.push('p.price < ?');
    params.push(filters.maxPricePaise / 100);
  }

  if (filters.dealsOnly) {
    whereClauses.push('p.mrp > p.price AND ((p.mrp - p.price) * 100 / p.mrp) >= 20');
  }

  const whereSql = whereClauses.join(' AND ');

  let orderBy = 'p.created_at DESC, p.id DESC';
  if (filters.sort === 'price_asc') orderBy = 'p.price ASC, p.id DESC';
  if (filters.sort === 'price_desc') orderBy = 'p.price DESC, p.id DESC';
  if (filters.sort === 'discount') {
    orderBy = 'CASE WHEN p.mrp > p.price THEN (p.mrp - p.price) / p.mrp ELSE 0 END DESC, p.id DESC';
  }

  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN categories sc ON sc.id = p.subcategory_id AND sc.deleted_at IS NULL
     WHERE ${whereSql}`,
    params,
  );

  const total = Number(countRow?.total ?? 0);
  if (total === 0) {
    return { items: [], total: 0, page, limit };
  }

  const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
  const safeOffset = Math.max(0, Math.trunc(offset));

  const rows = await queryRows<ProductSummaryRow>(
    `SELECT p.id, p.name, p.slug, p.sku, p.category_id,
            c.name AS category_name, c.slug AS category_slug,
            p.subcategory_id, sc.slug AS subcategory_slug,
            p.price, p.mrp, p.stock, p.has_variants,
            (
              SELECT pi.public_id
              FROM product_images pi
              WHERE pi.product_id = p.id
              ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
              LIMIT 1
            ) AS primary_public_id,
            (
              SELECT pi.url
              FROM product_images pi
              WHERE pi.product_id = p.id
              ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
              LIMIT 1
            ) AS primary_url,
            (
              SELECT pi.alt_text
              FROM product_images pi
              WHERE pi.product_id = p.id
              ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
              LIMIT 1
            ) AS primary_alt_text
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN categories sc ON sc.id = p.subcategory_id AND sc.deleted_at IS NULL
     WHERE ${whereSql}
     ORDER BY ${orderBy}
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params,
  );

  return {
    items: rows.map(mapProductSummary),
    total,
    page,
    limit,
  };
}

interface ProductDetailRow extends ProductSummaryRow {
  description: string | null;
  subcategory_name: string | null;
  subcategory_slug: string | null;
  weight_grams: number | null;
  meta_title: string | null;
  meta_description: string | null;
}

interface ProductImageRow extends RowDataPacket {
  id: number;
  public_id: string | null;
  url: string | null;
  alt_text: string | null;
  is_primary: number;
}

interface ProductVariantRow extends RowDataPacket {
  id: number;
  name: string;
  sku: string;
  attributes: string | Record<string, string> | null;
  price: string | number;
  mrp: string | number;
  stock: number;
}

export async function getProductBySlug(slug: string): Promise<PublicProductDetail | null> {
  const row = await queryOne<ProductDetailRow>(
    `SELECT p.id, p.name, p.slug, p.sku, p.description, p.category_id,
            c.name AS category_name, c.slug AS category_slug,
            sc.name AS subcategory_name, sc.slug AS subcategory_slug,
            p.price, p.mrp, p.stock, p.weight_grams,
            p.has_variants, p.meta_title, p.meta_description,
            NULL AS primary_public_id, NULL AS primary_url, NULL AS primary_alt_text
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN categories sc ON sc.id = p.subcategory_id AND sc.deleted_at IS NULL
     WHERE p.slug = ?
       AND p.is_active = 1
       AND p.deleted_at IS NULL
       AND c.is_active = 1
       AND c.deleted_at IS NULL
     LIMIT 1`,
    [slug],
  );

  if (!row) return null;

  const [imageRows, variantRows] = await Promise.all([
    queryRows<ProductImageRow>(
      `SELECT id, public_id, url, alt_text, is_primary
       FROM product_images
       WHERE product_id = ?
       ORDER BY is_primary DESC, display_order ASC, id ASC`,
      [row.id],
    ),
    row.has_variants === 1
      ? queryRows<ProductVariantRow>(
          `SELECT id, name, sku, attributes, price, mrp, stock
           FROM product_variants
           WHERE product_id = ? AND is_active = 1 AND deleted_at IS NULL
           ORDER BY id ASC`,
          [row.id],
        )
      : Promise.resolve([] as ProductVariantRow[]),
  ]);

  const images: PublicProductImage[] = imageRows.map((img) => ({
    id: img.id,
    variantId: null,
    url: resolveImageUrl(img.public_id, img.url, 900),
    altText: img.alt_text,
    isPrimary: img.is_primary === 1,
  }));

  const variants: PublicProductVariant[] = variantRows.map((v) => {
    let attrs: Record<string, string> = {};
    if (typeof v.attributes === 'string') {
      try {
        attrs = JSON.parse(v.attributes) as Record<string, string>;
      } catch {
        attrs = { Option: v.name };
      }
    } else if (v.attributes && typeof v.attributes === 'object') {
      attrs = v.attributes;
    } else {
      attrs = { Option: v.name };
    }
    return {
      id: v.id,
      sku: v.sku,
      attributes: attrs,
      sellingPricePaise: toPaise(Number(v.price)),
      originalPricePaise: toPaise(Number(v.mrp)),
      availableStock: Math.max(0, Number(v.stock)),
      weightGrams: row.weight_grams,
    };
  });

  const base = mapProductSummary(row);
  return {
    ...base,
    primaryImageUrl: images[0]?.url ?? null,
    primaryImageAlt: images[0]?.altText ?? null,
    description: row.description ?? '',
    subcategoryName: row.subcategory_name,
    subcategorySlug: row.subcategory_slug,
    weightGrams: row.weight_grams,
    seoTitle: row.meta_title,
    seoDescription: row.meta_description,
    images,
    variants,
  };
}
