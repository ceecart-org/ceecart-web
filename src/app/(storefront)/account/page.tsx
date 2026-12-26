'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStorefront } from '@/components/storefront/StorefrontContext';

interface CustomerProfile {
  userId: number;
  email: string;
  fullName: string;
  emailVerified: boolean;
}

export default function AccountPage() {
  const router = useRouter();
  const { refreshCartAndWishlist, openDrawer } = useStorefront();
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        const json = (await res.json()) as { ok: boolean; data?: CustomerProfile };
        return json.ok ? (json.data ?? null) : null;
      })
      .then((data) => {
        if (!cancelled) {
          setCustomer(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setCustomer(null);
    await refreshCartAndWishlist();
    router.refresh();
  };

  return (
    <main className="wrap" style={{ paddingTop: '28px', maxWidth: '880px' }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '28px', fontWeight: 800 }}>Your account</h1>

      {loading ? (
        <div className="cc-card">Loading account details...</div>
      ) : !customer ? (
        <div className="cc-card" style={{ display: 'grid', gap: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Sign in or create an account</h2>
          <p style={{ margin: 0, color: 'var(--muted)' }}>
            Sign in to view your profile, saved wishlist, and order history, or track a guest
            order using your order tracking token.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <Link href="/login" className="cc-btn">
              Sign in →
            </Link>
            <Link href="/register" className="cc-btn outline">
              Create account
            </Link>
            <Link href="/orders/track" className="cc-btn outline">
              Track guest order
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          <div className="cc-card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 800 }}>
                {customer.fullName}
              </h2>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14px' }}>
                {customer.email} ·{' '}
                <strong style={{ color: customer.emailVerified ? 'var(--green)' : '#b42318' }}>
                  {customer.emailVerified ? 'Email verified' : 'Email not verified'}
                </strong>
              </p>
            </div>
            <button type="button" className="cc-btn outline" onClick={() => void handleLogout()}>
              Sign out
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '14px',
            }}
          >
            <div className="cc-card">
              <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800 }}>Shopping cart</h3>
              <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: '13px' }}>
                Review items currently in your cart.
              </p>
              <Link href="/cart" className="cc-linkbtn">
                View cart →
              </Link>
            </div>

            <div className="cc-card">
              <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800 }}>Saved wishlist</h3>
              <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: '13px' }}>
                Browse products you saved for later.
              </p>
              <button type="button" className="cc-linkbtn" onClick={() => openDrawer('wish')}>
                Open wishlist →
              </button>
            </div>

            <div className="cc-card">
              <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800 }}>Track an order</h3>
              <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: '13px' }}>
                Check order status and shipping updates.
              </p>
              <Link href="/orders/track" className="cc-linkbtn">
                Track order →
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
