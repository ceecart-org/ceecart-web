import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'CeeCart Megastore privacy policy and data protection practices.',
};

export default function PrivacyPage() {
  return (
    <main className="wrap" style={{ paddingTop: '28px', maxWidth: '880px' }}>
      <div className="cc-card" style={{ display: 'grid', gap: '14px' }}>
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800 }}>Privacy Policy</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          CeeCart collects only the information necessary to manage your shopping cart, process
          orders, deliver shipments, and send essential transactional notifications.
        </p>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          Passwords are stored using strong cryptographic hashing (Argon2id), and session cookies
          are protected with HTTP-only and SameSite safeguards. Payment credentials are never stored
          by CeeCart.
        </p>
      </div>
    </main>
  );
}
