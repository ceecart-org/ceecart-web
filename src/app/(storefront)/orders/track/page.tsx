'use client';

import React, { useState } from 'react';
import { formatINR } from '@/lib/utils/money';

interface TrackedOrder {
  orderNumber: string;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  totalPaise: number;
  advancePaidPaise: number;
  remainingCodPaise: number;
  placedAt: string;
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [trackingToken, setTrackingToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, email, trackingToken }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: TrackedOrder;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? 'Order not found or tracking details do not match.');
        return;
      }
      setOrder(json.data);
    } catch {
      setError('Network error while checking order status.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="wrap" style={{ paddingTop: '36px', maxWidth: '580px' }}>
      <div className="cc-card">
        <h1 style={{ margin: '0 0 6px', fontSize: '26px', fontWeight: 800 }}>Track your order</h1>
        <p style={{ margin: '0 0 20px', color: 'var(--muted)', fontSize: '14px' }}>
          Enter your order number, email address, and secure tracking token.
        </p>

        <form onSubmit={handleTrack} style={{ display: 'grid', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Order number
            <input
              className="cc-input"
              type="text"
              required
              placeholder="e.g. CC-2026-00001"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
            />
          </label>

          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Email address
            <input
              className="cc-input"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Tracking token
            <input
              className="cc-input"
              type="text"
              required
              value={trackingToken}
              onChange={(e) => setTrackingToken(e.target.value)}
            />
          </label>

          {error ? <div className="cc-alert error">{error}</div> : null}

          <button className="cc-btn" type="submit" disabled={loading}>
            {loading ? 'Checking...' : 'Track order →'}
          </button>
        </form>

        {order ? (
          <div style={{ marginTop: '20px', borderTop: '1px solid var(--line)', paddingTop: '16px' }}>
            <h2 style={{ margin: '0 0 10px', fontSize: '18px', fontWeight: 800 }}>
              Order {order.orderNumber}
            </h2>
            <p style={{ margin: '4px 0', fontSize: '14px' }}>
              Status: <strong>{order.orderStatus}</strong>
            </p>
            <p style={{ margin: '4px 0', fontSize: '14px' }}>
              Payment: <strong>{order.paymentMethod}</strong> ({order.paymentStatus})
            </p>
            <p style={{ margin: '4px 0', fontSize: '14px' }}>
              Total: <strong>{formatINR(order.totalPaise)}</strong>
            </p>
            {order.remainingCodPaise > 0 ? (
              <p style={{ margin: '4px 0', fontSize: '14px' }}>
                Remaining COD due on delivery: <strong>{formatINR(order.remainingCodPaise)}</strong>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}
