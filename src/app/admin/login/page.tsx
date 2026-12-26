'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Invalid admin credentials');
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch {
      setError('Network error while signing in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="wrap" style={{ paddingTop: '42px', maxWidth: '480px' }}>
      <div className="cc-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', color: 'var(--green)' }}>
          <ShieldCheck size={24} />
          <span style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            CeeCart Administration
          </span>
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: '26px', fontWeight: 800 }}>Admin sign in</h1>
        <p style={{ margin: '0 0 20px', color: 'var(--muted)', fontSize: '14px' }}>
          Sign in with your administrator email and password to manage the store.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Admin email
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
            {submitting ? 'Signing in...' : 'Sign in to Admin →'}
          </button>
        </form>

        <p style={{ marginTop: '18px', fontSize: '13px', color: 'var(--muted)' }}>
          <Link href="/" style={{ color: 'var(--green)', fontWeight: 600 }}>
            ← Return to storefront
          </Link>
        </p>
      </div>
    </main>
  );
}
