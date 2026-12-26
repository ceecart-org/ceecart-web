'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStorefront } from '@/components/storefront/StorefrontContext';

export default function RegisterPage() {
  const router = useRouter();
  const { refreshCartAndWishlist } = useStorefront();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone: phone.trim() || undefined,
          password,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Registration failed');
        return;
      }
      await refreshCartAndWishlist();
      router.push('/account');
      router.refresh();
    } catch {
      setError('Network error while creating account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="wrap" style={{ paddingTop: '36px', maxWidth: '520px' }}>
      <div className="cc-card">
        <h1 style={{ margin: '0 0 6px', fontSize: '26px', fontWeight: 800 }}>Create your account</h1>
        <p style={{ margin: '0 0 20px', color: 'var(--muted)', fontSize: '14px' }}>
          Shop faster, save items to your wishlist, and track your orders.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Full name
            <input
              className="cc-input"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={submitting}
            />
          </label>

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
            Phone number (optional)
            <input
              className="cc-input"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={submitting}
            />
          </label>

          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Password (min 8 characters)
            <input
              className="cc-input"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
            />
          </label>

          {error ? <div className="cc-alert error">{error}</div> : null}

          <button className="cc-btn" type="submit" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account →'}
          </button>
        </form>

        <p style={{ marginTop: '18px', fontSize: '14px', textAlign: 'center' }}>
          Already have an account?{' '}
          <Link href="/login" style={{ color: 'var(--green)', fontWeight: 700 }}>
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
