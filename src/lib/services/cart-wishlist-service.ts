import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { executeWrite, queryOne, queryRows } from '@/lib/db/query';
import { withTransaction } from '@/lib/db/transaction';
import { buildCloudinaryImageUrl, getCloudinaryConfig } from '@/lib/integrations/cloudinary';
import { NotFoundError, ValidationError } from '@/lib/utils/errors';
import { toPaise } from '@/lib/utils/money';

export const GUEST_CART_COOKIE = 'ceecart_guest_cart';

export interface CartIdentity {
  userId?: number;
  guestToken?: string;
}

export interface CartItemView {
  id: number;
  productId: number;
  variantId: number | null;
  name: string;
  slug: string;
  sku: string;
  variantAttributes: Record<string, string> | null;
  unitPricePaise: number;
  originalPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  availableStock: number;
  imageUrl: string | null;
}

export interface CartView {
  items: CartItemView[];
  itemCount: number;
  subtotalPaise: number;
}

export interface WishlistItemView {
  productId: number;
  name: string;
  slug: string;
  categoryName: string;
  sellingPricePaise: number;
  originalPricePaise: number;
  availableStock: number;
  imageUrl: string | null;
}

function safeImageUrl(publicId: string | null, fallbackUrl: string | null): string | null {
  if (publicId && getCloudinaryConfig().configured) {
    try {
      return buildCloudinaryImageUrl(publicId, 300);
    } catch {
      // Fallback below
    }
  }
  return fallbackUrl && fallbackUrl.length > 0 ? fallbackUrl : null;
}

interface CartIdRow extends RowDataPacket {
  id: number;
}

interface ExistingLineRow extends RowDataPacket {
  id: number;
  quantity: number;
}

async function findCartId(identity: CartIdentity): Promise<number | null> {
  if (identity.userId) {
    const row = await queryOne<CartIdRow>('SELECT id FROM carts WHERE user_id = ? LIMIT 1', [
      identity.userId,
    ]);
    return row?.id ?? null;
  }
  if (identity.guestToken) {
    const row = await queryOne<CartIdRow>('SELECT id FROM carts WHERE session_id = ? LIMIT 1', [
      identity.guestToken,
    ]);
    return row?.id ?? null;
  }
  return null;
}

async function ensureCartId(identity: CartIdentity): Promise<number> {
  const existing = await findCartId(identity);
  if (existing) return existing;

  if (identity.userId) {
    const res = await executeWrite('INSERT INTO carts (user_id) VALUES (?)', [identity.userId]);
    return res.insertId;
  }
  if (identity.guestToken) {
    const res = await executeWrite('INSERT INTO carts (session_id) VALUES (?)', [
      identity.guestToken,
    ]);
    return res.insertId;
  }
  throw new ValidationError('Cart identity is required');
}

interface CartRow extends RowDataPacket {
  id: number;
  product_id: number;
  variant_id: number | null;
  quantity: number;
  name: string;
  slug: string;
  product_sku: string;
  variant_sku: string | null;
  variant_name: string | null;
  attributes: string | Record<string, string> | null;
  product_price: string | number;
  product_mrp: string | number;
  variant_price: string | number | null;
  variant_mrp: string | number | null;
  product_stock: number;
  variant_stock: number | null;
  primary_public_id: string | null;
  primary_url: string | null;
}

export async function getCart(identity: CartIdentity): Promise<CartView> {
  const cartId = await findCartId(identity);
  if (!cartId) {
    return { items: [], itemCount: 0, subtotalPaise: 0 };
  }

  const rows = await queryRows<CartRow>(
    `SELECT ci.id, ci.product_id, ci.variant_id, ci.quantity,
            p.name, p.slug, p.sku AS product_sku,
            p.price AS product_price,
            p.mrp AS product_mrp,
            p.stock AS product_stock,
            pv.sku AS variant_sku,
            pv.name AS variant_name,
            pv.attributes,
            pv.price AS variant_price,
            pv.mrp AS variant_mrp,
            pv.stock AS variant_stock,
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
            ) AS primary_url
     FROM cart_items ci
     INNER JOIN products p ON p.id = ci.product_id AND p.is_active = 1 AND p.deleted_at IS NULL
     LEFT JOIN product_variants pv ON pv.id = ci.variant_id AND pv.is_active = 1 AND pv.deleted_at IS NULL
     WHERE ci.cart_id = ?
     ORDER BY ci.id ASC`,
    [cartId],
  );

  let itemCount = 0;
  let subtotalPaise = 0;

  const items: CartItemView[] = rows.map((r) => {
    const unitPricePaise = toPaise(Number(r.variant_price ?? r.product_price));
    const originalPricePaise = toPaise(Number(r.variant_mrp ?? r.product_mrp));
    const availableStock = Math.max(0, Number(r.variant_stock ?? r.product_stock));
    const lineTotalPaise = unitPricePaise * r.quantity;
    itemCount += r.quantity;
    subtotalPaise += lineTotalPaise;

    let variantAttributes: Record<string, string> | null = null;
    if (typeof r.attributes === 'string') {
      try {
        variantAttributes = JSON.parse(r.attributes) as Record<string, string>;
      } catch {
        variantAttributes = r.variant_name ? { Option: r.variant_name } : null;
      }
    } else if (r.attributes && typeof r.attributes === 'object') {
      variantAttributes = r.attributes;
    }

    return {
      id: r.id,
      productId: r.product_id,
      variantId: r.variant_id,
      name: r.name,
      slug: r.slug,
      sku: r.variant_sku ?? r.product_sku,
      variantAttributes,
      unitPricePaise,
      originalPricePaise,
      quantity: r.quantity,
      lineTotalPaise,
      availableStock,
      imageUrl: safeImageUrl(r.primary_public_id, r.primary_url),
    };
  });

  return { items, itemCount, subtotalPaise };
}

interface StockCheckRow extends RowDataPacket {
  id: number;
  price: string | number;
  stock: number;
  has_variants: number;
}

interface VariantStockRow extends RowDataPacket {
  id: number;
  price: string | number;
  stock: number;
}

export async function addToCart(
  identity: CartIdentity,
  input: { productId: number; variantId?: number | null; quantity: number },
): Promise<CartView> {
  const product = await queryOne<StockCheckRow>(
    `SELECT id, price, stock, has_variants
     FROM products
     WHERE id = ? AND is_active = 1 AND deleted_at IS NULL
     LIMIT 1`,
    [input.productId],
  );
  if (!product) {
    throw new NotFoundError('Product not found or unavailable');
  }

  let available = Math.max(0, Number(product.stock));
  let unitPrice = Number(product.price);
  const variantId = input.variantId ?? null;

  if (product.has_variants === 1 && !variantId) {
    throw new ValidationError('Please select a product option before adding to cart');
  }

  if (variantId) {
    const variant = await queryOne<VariantStockRow>(
      `SELECT id, price, stock
       FROM product_variants
       WHERE id = ? AND product_id = ? AND is_active = 1 AND deleted_at IS NULL
       LIMIT 1`,
      [variantId, input.productId],
    );
    if (!variant) {
      throw new NotFoundError('Selected product option is unavailable');
    }
    available = Math.max(0, Number(variant.stock));
    unitPrice = Number(variant.price);
  }

  if (available < input.quantity) {
    throw new ValidationError(
      available === 0 ? 'This item is currently out of stock' : `Only ${available} units available`,
    );
  }

  const cartId = await ensureCartId(identity);

  const existingLine = await queryOne<ExistingLineRow>(
    `SELECT id, quantity FROM cart_items
     WHERE cart_id = ? AND product_id = ? AND (variant_id <=> ?)
     LIMIT 1`,
    [cartId, input.productId, variantId],
  );

  if (existingLine) {
    const nextQty = Math.min(available, existingLine.quantity + input.quantity);
    await executeWrite('UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?', [
      nextQty,
      existingLine.id,
      cartId,
    ]);
  } else {
    await executeWrite(
      `INSERT INTO cart_items (cart_id, product_id, variant_id, quantity, unit_price_snapshot)
       VALUES (?, ?, ?, ?, ?)`,
      [cartId, input.productId, variantId, input.quantity, unitPrice],
    );
  }

  return getCart(identity);
}

export async function updateCartItemQuantity(
  identity: CartIdentity,
  itemId: number,
  quantity: number,
): Promise<CartView> {
  const cartId = await findCartId(identity);
  if (!cartId) {
    return { items: [], itemCount: 0, subtotalPaise: 0 };
  }

  if (quantity <= 0) {
    await executeWrite('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [itemId, cartId]);
    return getCart(identity);
  }

  const item = await queryOne<StockCheckRow>(
    `SELECT ci.id,
            COALESCE(pv.price, p.price) AS price,
            COALESCE(pv.stock, p.stock) AS stock,
            p.has_variants
     FROM cart_items ci
     INNER JOIN products p ON p.id = ci.product_id AND p.is_active = 1 AND p.deleted_at IS NULL
     LEFT JOIN product_variants pv ON pv.id = ci.variant_id AND pv.is_active = 1 AND pv.deleted_at IS NULL
     WHERE ci.id = ? AND ci.cart_id = ?
     LIMIT 1`,
    [itemId, cartId],
  );
  if (!item) {
    throw new NotFoundError('Cart item not found');
  }

  const available = Math.max(0, Number(item.stock));
  if (quantity > available) {
    throw new ValidationError(`Only ${available} units available`);
  }

  await executeWrite('UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?', [
    quantity,
    itemId,
    cartId,
  ]);

  return getCart(identity);
}

export async function removeCartItem(identity: CartIdentity, itemId: number): Promise<CartView> {
  const cartId = await findCartId(identity);
  if (!cartId) {
    return { items: [], itemCount: 0, subtotalPaise: 0 };
  }
  await executeWrite('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [itemId, cartId]);
  return getCart(identity);
}

interface WishlistRow extends RowDataPacket {
  product_id: number;
  name: string;
  slug: string;
  category_name: string;
  price: string | number;
  mrp: string | number;
  stock: number;
  primary_public_id: string | null;
  primary_url: string | null;
}

export async function getWishlist(userId: number): Promise<WishlistItemView[]> {
  const rows = await queryRows<WishlistRow>(
    `SELECT p.id AS product_id, p.name, p.slug, c.name AS category_name,
            p.price, p.mrp, p.stock,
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
            ) AS primary_url
     FROM wishlists w
     INNER JOIN wishlist_items wi ON wi.wishlist_id = w.id
     INNER JOIN products p ON p.id = wi.product_id AND p.is_active = 1 AND p.deleted_at IS NULL
     INNER JOIN categories c ON c.id = p.category_id
     WHERE w.user_id = ?
     ORDER BY wi.created_at DESC`,
    [userId],
  );

  return rows.map((r) => ({
    productId: r.product_id,
    name: r.name,
    slug: r.slug,
    categoryName: r.category_name,
    sellingPricePaise: toPaise(Number(r.price)),
    originalPricePaise: toPaise(Number(r.mrp)),
    availableStock: Math.max(0, Number(r.stock)),
    imageUrl: safeImageUrl(r.primary_public_id, r.primary_url),
  }));
}

export async function toggleWishlistItem(
  userId: number,
  productId: number,
): Promise<{ saved: boolean; items: WishlistItemView[] }> {
  const product = await queryOne<CartIdRow>(
    'SELECT id FROM products WHERE id = ? AND is_active = 1 AND deleted_at IS NULL LIMIT 1',
    [productId],
  );
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  let wishlist = await queryOne<CartIdRow>('SELECT id FROM wishlists WHERE user_id = ? LIMIT 1', [
    userId,
  ]);
  if (!wishlist) {
    const res = await executeWrite('INSERT INTO wishlists (user_id) VALUES (?)', [userId]);
    wishlist = { id: res.insertId } as CartIdRow;
  }

  const existing = await queryOne<CartIdRow>(
    'SELECT id FROM wishlist_items WHERE wishlist_id = ? AND product_id = ? LIMIT 1',
    [wishlist.id, productId],
  );

  let saved: boolean;
  if (existing) {
    await executeWrite('DELETE FROM wishlist_items WHERE id = ?', [existing.id]);
    saved = false;
  } else {
    await executeWrite('INSERT INTO wishlist_items (wishlist_id, product_id) VALUES (?, ?)', [
      wishlist.id,
      productId,
    ]);
    saved = true;
  }

  const items = await getWishlist(userId);
  return { saved, items };
}

interface GuestMergeItemRow extends RowDataPacket {
  product_id: number;
  variant_id: number | null;
  quantity: number;
  product_active: number | null;
  product_deleted: Date | null;
  has_variants: number | null;
  product_price: string | number | null;
  product_stock: number | null;
  variant_active: number | null;
  variant_deleted: Date | null;
  variant_price: string | number | null;
  variant_stock: number | null;
}

export interface CartMergeResult {
  mergedItems: number;
  skippedItems: number;
}

/**
 * Transactionally merges a guest cart into an authenticated customer's cart.
 * Must only be invoked after server-side authentication establishes `userId`.
 */
export async function mergeGuestCartIntoCustomer(
  guestToken: string,
  userId: number,
): Promise<CartMergeResult> {
  if (!guestToken || guestToken.length < 32 || !Number.isInteger(userId) || userId <= 0) {
    return { mergedItems: 0, skippedItems: 0 };
  }

  return withTransaction(async (tx) => {
    const guestCart = await queryOne<CartIdRow>(
      'SELECT id FROM carts WHERE session_id = ? LIMIT 1 FOR UPDATE',
      [guestToken],
      tx,
    );
    if (!guestCart) {
      return { mergedItems: 0, skippedItems: 0 };
    }

    const guestItems = await queryRows<GuestMergeItemRow>(
      `SELECT ci.product_id, ci.variant_id, ci.quantity,
              p.is_active AS product_active, p.deleted_at AS product_deleted,
              p.has_variants, p.price AS product_price, p.stock AS product_stock,
              pv.is_active AS variant_active, pv.deleted_at AS variant_deleted,
              pv.price AS variant_price, pv.stock AS variant_stock
       FROM cart_items ci
       LEFT JOIN products p ON p.id = ci.product_id
       LEFT JOIN product_variants pv ON pv.id = ci.variant_id AND pv.product_id = ci.product_id
       WHERE ci.cart_id = ?`,
      [guestCart.id],
      tx,
    );

    let mergedItems = 0;
    let skippedItems = 0;

    if (guestItems.length > 0) {
      let customerCart = await queryOne<CartIdRow>(
        'SELECT id FROM carts WHERE user_id = ? LIMIT 1 FOR UPDATE',
        [userId],
        tx,
      );
      if (!customerCart) {
        const created = await executeWrite(
          'INSERT INTO carts (user_id) VALUES (?)',
          [userId],
          tx,
        );
        customerCart = { id: created.insertId } as CartIdRow;
      }

      for (const item of guestItems) {
        const productActive = item.product_active === 1 && item.product_deleted === null;
        const variantValid =
          item.has_variants !== 1
            ? item.variant_id === null
            : item.variant_id !== null &&
              item.variant_active === 1 &&
              item.variant_deleted === null;

        if (!productActive || !variantValid) {
          skippedItems += 1;
          continue;
        }

        const availableStock = Math.max(
          0,
          Number(item.variant_id !== null ? item.variant_stock : item.product_stock),
        );
        if (availableStock <= 0) {
          skippedItems += 1;
          continue;
        }

        const unitPrice = Number(
          item.variant_id !== null ? item.variant_price : item.product_price,
        );
        const qtyToAdd = Math.min(Math.max(1, Number(item.quantity)), availableStock);

        const existingLine = await queryOne<ExistingLineRow>(
          `SELECT id, quantity FROM cart_items
           WHERE cart_id = ? AND product_id = ? AND (variant_id <=> ?)
           LIMIT 1`,
          [customerCart.id, item.product_id, item.variant_id],
          tx,
        );

        if (existingLine) {
          const nextQty = Math.min(availableStock, existingLine.quantity + qtyToAdd);
          await executeWrite(
            'UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?',
            [nextQty, existingLine.id, customerCart.id],
            tx,
          );
        } else {
          await executeWrite(
            `INSERT INTO cart_items (cart_id, product_id, variant_id, quantity, unit_price_snapshot)
             VALUES (?, ?, ?, ?, ?)`,
            [customerCart.id, item.product_id, item.variant_id, qtyToAdd, unitPrice],
            tx,
          );
        }
        mergedItems += 1;
      }
    }

    await executeWrite('DELETE FROM carts WHERE id = ?', [guestCart.id], tx);
    return { mergedItems, skippedItems };
  });
}
