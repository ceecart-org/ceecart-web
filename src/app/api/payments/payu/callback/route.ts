import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { executeWrite, queryOne, queryRows } from '@/lib/db/query';
import { withTransaction } from '@/lib/db/transaction';
import { verifyPayUResponseHash } from '@/lib/integrations/payu';

interface PaymentOrderRow extends RowDataPacket {
  payment_id: number;
  order_id: number;
  order_number: string;
  user_id: number | null;
  payment_type: 'full' | 'cod_advance' | 'cod_balance';
  payment_status: string;
  address_snapshot: string | { guestToken?: string | null } | null;
}

interface OrderItemRow extends RowDataPacket {
  product_id: number;
  variant_id: number | null;
  quantity: number;
}

interface CartIdRow extends RowDataPacket {
  id: number;
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    params[k] = typeof v === 'string' ? v : '';
  }

  const txnid = params.txnid ?? '';
  const status = (params.status ?? '').toLowerCase();
  const hashValid = verifyPayUResponseHash(params);
  const origin = new URL(request.url).origin;

  if (!txnid) {
    return NextResponse.redirect(`${origin}/checkout/result?status=failed&reason=Missing+transaction+ID`, 303);
  }

  const row = await queryOne<PaymentOrderRow>(
    `SELECT p.id AS payment_id, p.order_id, o.order_number, o.user_id,
            p.payment_type, p.status AS payment_status, o.address_snapshot
     FROM payments p
     INNER JOIN orders o ON o.id = p.order_id
     WHERE p.txnid = ?
     LIMIT 1`,
    [txnid],
  );

  if (!row) {
    return NextResponse.redirect(`${origin}/checkout/result?status=failed&reason=Order+not+found`, 303);
  }

  const txIdemKey = `cb:${txnid}:${params.mihpayid || status || 'unknown'}`;

  await withTransaction(async (tx) => {
    await executeWrite(
      `INSERT IGNORE INTO payment_transactions (
         payment_id, event_source, idempotency_key, gateway_status, hash_verified, raw_payload_json
       ) VALUES (?, 'callback', ?, ?, ?, ?)`,
      [
        row.payment_id,
        txIdemKey,
        status || 'unknown',
        hashValid ? 1 : 0,
        JSON.stringify(params),
      ],
      tx,
    );

    if (hashValid && status === 'success') {
      if (row.payment_status !== 'success') {
        await executeWrite(
          `UPDATE payments
           SET status = 'success',
               mihpayid = ?,
               bank_ref_num = ?,
               mode = ?,
               hash_verified = 1,
               raw_response = ?,
               paid_at = UTC_TIMESTAMP()
           WHERE id = ?`,
          [
            params.mihpayid || null,
            params.bank_ref_num || null,
            params.mode || null,
            JSON.stringify(params),
            row.payment_id,
          ],
          tx,
        );

        const nextOrderPaymentStatus =
          row.payment_type === 'cod_advance' ? 'advance_paid' : 'paid';

        await executeWrite(
          `UPDATE orders
           SET order_status = 'confirmed',
               payment_status = ?
           WHERE id = ?`,
          [nextOrderPaymentStatus, row.order_id],
          tx,
        );

        const items = await queryRows<OrderItemRow>(
          'SELECT product_id, variant_id, quantity FROM order_items WHERE order_id = ?',
          [row.order_id],
          tx,
        );
        for (const item of items) {
          if (item.variant_id) {
            await executeWrite(
              'UPDATE product_variants SET stock = GREATEST(0, stock - ?) WHERE id = ?',
              [item.quantity, item.variant_id],
              tx,
            );
          } else {
            await executeWrite(
              'UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?',
              [item.quantity, item.product_id],
              tx,
            );
          }
        }

        const parsedAddr =
          typeof row.address_snapshot === 'string'
            ? (JSON.parse(row.address_snapshot) as { guestToken?: string | null })
            : row.address_snapshot;
        const guestToken = parsedAddr?.guestToken ?? null;

        const cartRow = row.user_id
          ? await queryOne<CartIdRow>(
              'SELECT id FROM carts WHERE user_id = ? LIMIT 1',
              [row.user_id],
              tx,
            )
          : guestToken
            ? await queryOne<CartIdRow>(
                'SELECT id FROM carts WHERE guest_token = ? LIMIT 1',
                [guestToken],
                tx,
              )
            : null;

        if (cartRow) {
          await executeWrite('DELETE FROM cart_items WHERE cart_id = ?', [cartRow.id], tx);
        }
      }
    } else if (row.payment_status !== 'success') {
      await executeWrite(
        `UPDATE payments
         SET status = 'failed',
             hash_verified = ?,
             error_code = ?,
             error_message = ?,
             raw_response = ?
         WHERE id = ?`,
        [
          hashValid ? 1 : 0,
          params.error || null,
          params.error_Message || (!hashValid ? 'Hash verification failed' : 'Payment failed'),
          JSON.stringify(params),
          row.payment_id,
        ],
        tx,
      );

      await executeWrite(
        `UPDATE orders SET payment_status = 'failed' WHERE id = ? AND order_status = 'pending_payment'`,
        [row.order_id],
        tx,
      );
    }
  });

  if (hashValid && status === 'success') {
    return NextResponse.redirect(
      `${origin}/checkout/result?status=success&orderNumber=${encodeURIComponent(row.order_number)}&txnid=${encodeURIComponent(txnid)}`,
      303,
    );
  }

  const reason = !hashValid
    ? 'Payment verification failed'
    : params.error_Message || 'Payment was not completed';

  return NextResponse.redirect(
    `${origin}/checkout/result?status=failed&orderNumber=${encodeURIComponent(row.order_number)}&txnid=${encodeURIComponent(txnid)}&reason=${encodeURIComponent(reason)}`,
    303,
  );
}
