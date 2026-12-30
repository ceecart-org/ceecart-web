'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CustomerAuthCard } from '@/components/storefront/CustomerAuthCard';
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

  const loadCustomer = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!res.ok) {
        setCustomer(null);
        return;
      }
      const json = (await res.json()) as { ok: boolean; data?: CustomerProfile };
      setCustomer(json.ok ? (json.data ?? null) : null);
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomer();
  }, [loadCustomer]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setCustomer(null);
    await refreshCartAndWishlist();
    router.refresh();
  };

  return (
    <main className="wrap" style={{ paddingTop: '28px', paddingBottom: '48px', maxWidth: '880px' }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '28px', fontWeight: 800 }}>Your account</h1>

      {loading ? (
        <div className="cc-card">Loading account details...</div>
      ) : !customer ? (
        <CustomerAuthCard initialTab="login" onAuthenticated={loadCustomer} />
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          <div
            className="cc-card"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
              alignItems: 'center',
            }}
          >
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
                Check delivery status using your order number and token.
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
