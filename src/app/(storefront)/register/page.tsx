import { CustomerAuthCard } from '@/components/storefront/CustomerAuthCard';

export default function RegisterPage() {
  return (
    <main className="wrap" style={{ paddingTop: '32px', paddingBottom: '48px', maxWidth: '640px' }}>
      <CustomerAuthCard initialTab="register" />
    </main>
  );
}
