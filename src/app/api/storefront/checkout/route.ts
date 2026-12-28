import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getServerEnv } from '@/config/env';
import { executeWrite, queryOne } from '@/lib/db/query';
import { withTransaction } from '@/lib/db/transaction';
import { buildSignedPayUCheckout } from '@/lib/integrations/payu';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { getSessionFromCookies } from '@/lib/security/session';
import {
  getCart,
  GUEST_CART_COOKIE,
  type CartIdentity,
} from '@/lib/services/cart-wishlist-service';
import {
  calculateCheckoutBreakdown,
  getCheckoutConfig,
} from '@/lib/services/checkout-settings-service';
import { MIN_ORDER_CHECKOUT_PAISE } from '@/lib/utils/checkout-pricing';
import { toErrorResponse, ValidationError } from '@/lib/utils/errors';

const CheckoutSchema = z.object({
  paymentMethod: z.enum(['online', 'cod']),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(180).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Enter a valid 10-digit mobile number'),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  street: z.string().trim().min(4, 'Street address is required').max(300),
  city: z.string().trim().min(2, 'District is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
});

interface CartIdRow extends RowDataPacket {
  id: number;
}

async function resolveExistingCartIdentity(): Promise<CartIdentity | null> {
  const session = await getSessionFromCookies('customer');
  if (session) {
    return { userId: session.subjectId };
  }
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(GUEST_CART_COOKIE)?.value;
  if (guestToken && guestToken.length >= 16) {
    return { guestToken };
  }
  return null;
}

function toRupeesString(paise: number): string {
  return (paise / 100).toFixed(2);
}

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({
      key: `storefront:checkout:${ip}`,
      limit: 15,
      windowMs: 5 * 60 * 1000,
    });

    const body = CheckoutSchema.parse(await request.json());
    const identity = await resolveExistingCartIdentity();
    if (!identity) {
      throw new ValidationError('Your cart is empty.');
    }

    const [cart, config] = await Promise.all([getCart(identity), getCheckoutConfig()]);
    if (cart.items.length === 0) {
      throw new ValidationError('Your cart is empty.');
    }

    if (cart.subtotalPaise < MIN_ORDER_CHECKOUT_PAISE) {
      throw new ValidationError(
        'Minimum order amount is ₹399.00 to checkout. Please add more items for free delivery.',
      );
    }

    for (const item of cart.items) {
      if (item.availableStock < item.quantity) {
        throw new ValidationError(
          `Insufficient stock for ${item.name} (available: ${item.availableStock}).`,
        );
      }
    }

    const breakdown = calculateCheckoutBreakdown(
      cart.subtotalPaise,
      body.paymentMethod,
      config,
    );

    if (body.paymentMethod === 'cod' && !breakdown.codEligible) {
      throw new ValidationError(
        breakdown.codIneligibleReason ?? 'Cash on Delivery is not available for this order.',
      );
    }

    const env = getServerEnv();
    const requestOrigin = new URL(request.url).origin;
    const baseUrl = (env.APP_URL || requestOrigin).replace(/\/+$/, '');

    const orderNumber = `CC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const txnid = `TXN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const dbOrderPaymentMethod =
      body.paymentMethod === 'online'
        ? 'payu_prepaid'
        : breakdown.payableNowPaise > 0
          ? 'cod_advance'
          : 'cod';

    const initialOrderStatus = breakdown.payableNowPaise > 0 ? 'pending_payment' : 'confirmed';
    const addressSnapshot = JSON.stringify({
      fullName: body.fullName,
      email: body.email || null,
      phone: body.phone,
      pincode: body.pincode,
      street: body.street,
      city: body.city,
      state: body.state,
      guestToken: identity.guestToken ?? null,
    });

    await withTransaction(async (tx) => {
      const orderRes = await executeWrite(
        `INSERT INTO orders (
           order_number, user_id, address_snapshot, order_status, payment_method, payment_status,
           subtotal_amount, shipping_amount, discount_amount, tax_amount, total_amount,
           cod_advance_amount, remaining_cod_amount, idempotency_key
         ) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, '0.00', '0.00', ?, ?, ?, ?)`,
        [
          orderNumber,
          identity.userId ?? null,
          addressSnapshot,
          initialOrderStatus,
          dbOrderPaymentMethod,
          toRupeesString(breakdown.subtotalPaise),
          toRupeesString(breakdown.shippingPaise),
          toRupeesString(breakdown.totalPaise),
          toRupeesString(breakdown.codAdvancePaise),
          toRupeesString(breakdown.remainingCodPaise),
          txnid,
        ],
        tx,
      );

      for (const item of cart.items) {
        const variantLabel =
          item.variantAttributes && Object.keys(item.variantAttributes).length > 0
            ? Object.values(item.variantAttributes).join(' / ')
            : null;
        await executeWrite(
          `INSERT INTO order_items (
             order_id, product_id, variant_id, product_name_snapshot, variant_name_snapshot,
             sku_snapshot, image_url_snapshot, quantity, unit_price, mrp, line_total
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderRes.insertId,
            item.productId,
            item.variantId,
            item.name,
            variantLabel,
            item.sku,
            item.imageUrl,
            item.quantity,
            toRupeesString(item.unitPricePaise),
            toRupeesString(item.originalPricePaise),
            toRupeesString(item.lineTotalPaise),
          ],
          tx,
        );
      }

      const paymentType =
        body.paymentMethod === 'online'
          ? 'full'
          : breakdown.payableNowPaise > 0
            ? 'cod_advance'
            : 'cod_balance';

      await executeWrite(
        `INSERT INTO payments (
           order_id, user_id, gateway, payment_type, txnid, amount, currency, status
         ) VALUES (?, ?, ?, ?, ?, ?, 'INR', 'initiated')`,
        [
          orderRes.insertId,
          identity.userId ?? null,
          breakdown.payableNowPaise > 0 ? 'payu' : 'cod',
          paymentType,
          txnid,
          toRupeesString(breakdown.payableNowPaise),
        ],
        tx,
      );

      if (breakdown.payableNowPaise === 0) {
        const cartRow = identity.userId
          ? await queryOne<CartIdRow>(
              'SELECT id FROM carts WHERE user_id = ? LIMIT 1',
              [identity.userId],
              tx,
            )
          : await queryOne<CartIdRow>(
              'SELECT id FROM carts WHERE guest_token = ? LIMIT 1',
              [identity.guestToken ?? null],
              tx,
            );
        if (cartRow) {
          await executeWrite('DELETE FROM cart_items WHERE cart_id = ?', [cartRow.id], tx);
        }
      }
    });

    if (breakdown.payableNowPaise === 0) {
      return NextResponse.json(
        {
          ok: true,
          data: {
            mode: 'direct_cod',
            orderNumber,
          },
        },
        { status: 200 },
      );
    }

    const firstName = body.fullName.split(/\s+/)[0] || 'Customer';
    const productinfo =
      body.paymentMethod === 'cod'
        ? `CeeCart COD Advance (${orderNumber})`
        : `CeeCart Order (${orderNumber})`;
    const callbackUrl = `${baseUrl}/api/payments/payu/callback`;

    const payu = buildSignedPayUCheckout({
      txnid,
      amountRupees: toRupeesString(breakdown.payableNowPaise),
      productinfo,
      firstname: firstName,
      email: body.email || 'orders@ceecart.com',
      phone: body.phone,
      surl: callbackUrl,
      furl: callbackUrl,
    });

    return NextResponse.json(
      {
        ok: true,
        data: {
          mode: 'payu',
          orderNumber,
          txnid,
          payu,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
