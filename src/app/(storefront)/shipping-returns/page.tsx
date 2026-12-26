import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Shipping & Return Policies',
  description: 'Delivery timelines, shipping charges, and return policy at CeeCart Megastore.',
};

export default function ShippingReturnsPage() {
  return (
    <main className="wrap" style={{ paddingTop: '28px', maxWidth: '880px' }}>
      <div className="cc-card" style={{ display: 'grid', gap: '14px' }}>
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800 }}>
          Shipping &amp; Return Policies
        </h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          Applicable shipping charges and estimated delivery timelines are displayed clearly at
          checkout based on your order total and store shipping configuration.
        </p>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          If you receive a damaged, defective, or incorrect item, please contact our support team
          with your order number so we can assist with a return or replacement.
        </p>
        <div>
          <Link href="/contact" className="cc-btn">
            Contact support →
          </Link>
        </div>
      </div>
    </main>
  );
}
