'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStorefront } from '@/components/storefront/StorefrontContext';

export default function LoginPage() {
  const router = useRouter();
  const { refreshCartAndWishlist } = useStorefront();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Sign in failed');
        return;
      }
      await refreshCartAndWishlist();
      router.push('/account');
      router.refresh();
    } catch {
      setError('Network error while signing in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="wrap" style={{ paddingTop: '36px', maxWidth: '520px' }}>
      <div className="cc-card">
        <h1 style={{ margin: '0 0 6px', fontSize: '26px', fontWeight: 800 }}>Sign in to CeeCart</h1>
        <p style={{ margin: '0 0 20px', color: 'var(--muted)', fontSize: '14px' }}>
          Access your orders, saved addresses, and wishlist.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Email address
            <input
              className="cc-input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
            />
          </label>

          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Password
            <input
              className="cc-input"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
            />
          </label>

          {error ? <div className="cc-alert error">{error}</div> : null}

          <button className="cc-btn" type="submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in →'}
          </button>
        </form>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            marginTop: '18px',
            fontSize: '14px',
          }}
        >
          <Link href="/forgot-password" style={{ color: 'var(--green)', fontWeight: 600 }}>
            Forgot password?
          </Link>
          <span>
            New customer?{' '}
            <Link href="/register" style={{ color: 'var(--green)', fontWeight: 700 }}>
              Create account
            </Link>
          </span>
        </div>
      </div>
    </main>
  );
}
