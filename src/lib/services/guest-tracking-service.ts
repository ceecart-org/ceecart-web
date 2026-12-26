import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { queryOne } from '@/lib/db/query';
import { hashToken, timingSafeEqualHex } from '@/lib/security/tokens';
import { NotFoundError } from '@/lib/utils/errors';

interface GuestOrderRow extends RowDataPacket {
  order_number: string;
  status: string;
  payment_mode: string;
  payment_status: string;
  total_paise: number;
  advance_paid_paise: number;
  remaining_cod_paise: number;
  tracking_carrier: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  guest_tracking_token_hash: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface GuestOrderTrackingView {
  orderNumber: string;
  status: string;
  paymentMode: string;
  paymentStatus: string;
  totalPaise: number;
  advancePaidPaise: number;
  remainingCodPaise: number;
  trackingCarrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Verifies a guest tracking token in constant time and returns non-sensitive
 * order status & shipment tracking details (omitting PII such as address, email, phone).
 */
export async function trackGuestOrder(
  orderNumber: string,
  rawToken: string,
): Promise<GuestOrderTrackingView> {
  const row = await queryOne<GuestOrderRow>(
    `SELECT order_number, status, payment_mode, payment_status,
            total_paise, advance_paid_paise, remaining_cod_paise,
            tracking_carrier, tracking_number, tracking_url,
            guest_tracking_token_hash, created_at, updated_at
     FROM orders
     WHERE order_number = ? AND is_guest = 1
     LIMIT 1`,
    [orderNumber],
  );

  if (!row || !row.guest_tracking_token_hash) {
    throw new NotFoundError('Order not found or invalid tracking token');
  }

  const providedHash = hashToken(rawToken);
  if (!timingSafeEqualHex(providedHash, row.guest_tracking_token_hash)) {
    throw new NotFoundError('Order not found or invalid tracking token');
  }

  return {
    orderNumber: row.order_number,
    status: row.status,
    paymentMode: row.payment_mode,
    paymentStatus: row.payment_status,
    totalPaise: row.total_paise,
    advancePaidPaise: row.advance_paid_paise,
    remainingCodPaise: row.remaining_cod_paise,
    trackingCarrier: row.tracking_carrier,
    trackingNumber: row.tracking_number,
    trackingUrl: row.tracking_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
