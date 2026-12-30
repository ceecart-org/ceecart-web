'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCw, WifiOff } from 'lucide-react';

export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Storefront error:', error);
  }, [error]);

  const isConnectionError =
    error.message.includes('ENOTFOUND') ||
    error.message.includes('EAI_AGAIN') ||
    error.message.includes('ETIMEDOUT') ||
    error.message.includes('ECONNREFUSED');

  return (
    <main className="cc-main">
      <div className="wrap" style={{ padding: '56px 16px' }}>
        <div
          className="cc-card"
          style={{
            maxWidth: '520px',
            margin: '0 auto',
            padding: '32px 26px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '999px',
              background: '#eef7f1',
              color: 'var(--green)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <WifiOff size={24} />
          </div>
          <h1 style={{ margin: 0, fontSize: '21px', fontWeight: 800 }}>
            {isConnectionError ? 'Unable to reach store database' : 'Something went wrong'}
          </h1>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)', lineHeight: 1.55 }}>
            {isConnectionError
              ? 'Your network or DNS could not reach TiDB Cloud right now. Please check your internet connection and try again.'
              : 'An unexpected error occurred while loading this page.'}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
            <button type="button" className="cc-btn" onClick={() => reset()}>
              <RefreshCw size={15} />
              <span>Try again</span>
            </button>
            <Link href="/" className="cc-btn-ghost">
              Back to home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
