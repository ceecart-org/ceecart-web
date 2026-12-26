'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Missing reset token. Please use the link from your email.');
      return;
    }
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Password reset failed');
        return;
      }
      setMessage(json.message ?? 'Your password has been updated. You can now sign in.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cc-card">
      <h1 style={{ margin: '0 0 6px', fontSize: '26px', fontWeight: 800 }}>Choose a new password</h1>
      <p style={{ margin: '0 0 20px', color: 'var(--muted)', fontSize: '14px' }}>
        Enter a strong password of at least 8 characters.
      </p>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
        <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
          New password
          <input
            className="cc-input"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={submitting}
          />
        </label>

        {error ? <div className="cc-alert error">{error}</div> : null}
        {message ? <div className="cc-alert success">{message}</div> : null}

        <button className="cc-btn" type="submit" disabled={submitting}>
          {submitting ? 'Updating...' : 'Update password →'}
        </button>
      </form>

      <p style={{ marginTop: '18px', fontSize: '14px' }}>
        <Link href="/login" style={{ color: 'var(--green)', fontWeight: 700 }}>
          Go to sign in →
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="wrap" style={{ paddingTop: '36px', maxWidth: '520px' }}>
      <Suspense fallback={<div className="cc-card">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
