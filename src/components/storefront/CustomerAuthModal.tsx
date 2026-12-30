'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { CustomerAuthCard } from '@/components/storefront/CustomerAuthCard';
import { useStorefront } from '@/components/storefront/StorefrontContext';

export function CustomerAuthModal() {
  const router = useRouter();
  const { authModalMode, closeAuthModal } = useStorefront();

  useEffect(() => {
    if (!authModalMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalMode, closeAuthModal]);

  if (!authModalMode) return null;

  return (
    <div
      className="cc-auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Account sign in"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="cc-auth-modal">
        <div className="cc-auth-modal-accent" aria-hidden="true" />
        <button
          type="button"
          className="cc-auth-modal-close"
          onClick={closeAuthModal}
          aria-label="Close sign in popup"
        >
          <X size={17} strokeWidth={2.2} />
        </button>

        <CustomerAuthCard
          key={authModalMode}
          initialTab={authModalMode}
          embeddedInModal
          onAuthenticated={() => {
            closeAuthModal();
            router.push('/account');
          }}
        />
      </div>
    </div>
  );
}
