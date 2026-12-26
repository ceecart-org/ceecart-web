import type { Metadata } from 'next';
import { ContactForm } from '@/components/storefront/ContactForm';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with CeeCart Megastore customer support.',
};

export default function ContactPage() {
  return (
    <main className="wrap" style={{ paddingTop: '28px', maxWidth: '720px' }}>
      <div className="cc-panel">
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800 }}>Contact us</h1>
        <p>Questions about a product, an order, or a return? Send us a message below.</p>
        <ContactForm />
      </div>
    </main>
  );
}
