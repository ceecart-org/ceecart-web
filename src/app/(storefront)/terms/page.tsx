import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: 'Terms and conditions for shopping on CeeCart Megastore.',
};

export default function TermsPage() {
  return (
    <main className="wrap" style={{ paddingTop: '28px', maxWidth: '880px' }}>
      <div className="cc-card" style={{ display: 'grid', gap: '14px' }}>
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800 }}>Terms &amp; Conditions</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          All product prices on CeeCart Megastore are listed in Indian Rupees (INR ₹) and are
          subject to availability. Orders are confirmed only after server-side inventory and
          payment verification.
        </p>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          For Cash on Delivery orders where an advance payment is enabled, the configured advance
          must be completed online before the order is confirmed.
        </p>
      </div>
    </main>
  );
}
