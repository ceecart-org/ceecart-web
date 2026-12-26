import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerEnv } from '@/config/env';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { getSessionFromCookies } from '@/lib/security/session';
import { generateSecureToken } from '@/lib/security/tokens';
import {
  addToCart,
  getCart,
  GUEST_CART_COOKIE,
  removeCartItem,
  updateCartItemQuantity,
  type CartIdentity,
} from '@/lib/services/cart-wishlist-service';
import { toErrorResponse } from '@/lib/utils/errors';

const GUEST_CART_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const AddItemSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable().optional(),
  quantity: z.number().int().min(1).max(20).default(1),
});

const UpdateItemSchema = z.object({
  itemId: z.number().int().positive(),
  quantity: z.number().int().min(0).max(20),
});

const DeleteItemSchema = z.object({
  itemId: z.number().int().positive(),
});

async function resolveCartIdentity(createGuestIfMissing: boolean): Promise<{
  identity: CartIdentity;
  newGuestToken?: string;
}> {
  const session = await getSessionFromCookies('customer');
  if (session) {
    return { identity: { userId: session.subjectId } };
  }

  const cookieStore = await cookies();
  const existingGuest = cookieStore.get(GUEST_CART_COOKIE)?.value;
  if (existingGuest && existingGuest.length >= 32) {
    return { identity: { guestToken: existingGuest } };
  }

  if (!createGuestIfMissing) {
    return { identity: {} };
  }

  const newGuestToken = generateSecureToken(32);
  return { identity: { guestToken: newGuestToken }, newGuestToken };
}

function attachGuestCookie(res: NextResponse, guestToken?: string) {
  if (!guestToken) return res;
  res.cookies.set(GUEST_CART_COOKIE, guestToken, {
    httpOnly: true,
    secure: getServerEnv().NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: GUEST_CART_TTL_SECONDS,
  });
  return res;
}

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    checkRateLimit({ key: `storefront:cart:read:${ip}`, limit: 120, windowMs: 60 * 1000 });
    const { identity } = await resolveCartIdentity(false);
    const cart = await getCart(identity);
    return NextResponse.json({ ok: true, data: cart }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `storefront:cart:write:${ip}`, limit: 60, windowMs: 60 * 1000 });
    const body = AddItemSchema.parse(await request.json());
    const { identity, newGuestToken } = await resolveCartIdentity(true);
    const cart = await addToCart(identity, body);
    const res = NextResponse.json({ ok: true, data: cart }, { status: 200 });
    return attachGuestCookie(res, newGuestToken);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `storefront:cart:write:${ip}`, limit: 60, windowMs: 60 * 1000 });
    const body = UpdateItemSchema.parse(await request.json());
    const { identity } = await resolveCartIdentity(false);
    const cart = await updateCartItemQuantity(identity, body.itemId, body.quantity);
    return NextResponse.json({ ok: true, data: cart }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `storefront:cart:write:${ip}`, limit: 60, windowMs: 60 * 1000 });
    const body = DeleteItemSchema.parse(await request.json());
    const { identity } = await resolveCartIdentity(false);
    const cart = await removeCartItem(identity, body.itemId);
    return NextResponse.json({ ok: true, data: cart }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
