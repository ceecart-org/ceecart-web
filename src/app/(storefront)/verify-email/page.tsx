'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing.');
      return;
    }

    let cancelled = false;
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          ok: boolean;
          message?: string;
          error?: { message?: string };
        };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setStatus('error');
          setMessage(json.error?.message ?? 'Email verification failed.');
          return;
        }
        setStatus('success');
        setMessage(json.message ?? 'Your email address has been verified.');
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('error');
          setMessage('Network error during email verification.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="cc-card">
      <h1 style={{ margin: '0 0 12px', fontSize: '26px', fontWeight: 800 }}>Email verification</h1>
      <div className={`cc-alert ${status === 'error' ? 'error' : 'success'}`}>{message}</div>
      <div style={{ marginTop: '18px' }}>
        <Link href="/account" className="cc-btn">
          Go to account →
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <main className="wrap" style={{ paddingTop: '36px', maxWidth: '520px' }}>
      <Suspense fallback={<div className="cc-card">Loading...</div>}>
        <VerifyEmailContent />
      </Suspense>
    </main>
  );
}
