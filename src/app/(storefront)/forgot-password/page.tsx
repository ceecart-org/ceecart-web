'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Could not process request');
        return;
      }
      setMessage(
        json.message ?? 'If an account matches that email, a password reset link has been sent.',
      );
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="wrap" style={{ paddingTop: '36px', maxWidth: '520px' }}>
      <div className="cc-card">
        <h1 style={{ margin: '0 0 6px', fontSize: '26px', fontWeight: 800 }}>Reset your password</h1>
        <p style={{ margin: '0 0 20px', color: 'var(--muted)', fontSize: '14px' }}>
          Enter your registered email address and we will send password reset instructions.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '5px', fontSize: '13px', fontWeight: 700 }}>
            Email address
            <input
              className="cc-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
            />
          </label>

          {error ? <div className="cc-alert error">{error}</div> : null}
          {message ? <div className="cc-alert success">{message}</div> : null}

          <button className="cc-btn" type="submit" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send reset link →'}
          </button>
        </form>

        <p style={{ marginTop: '18px', fontSize: '14px' }}>
          <Link href="/login" style={{ color: 'var(--green)', fontWeight: 700 }}>
            ← Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
