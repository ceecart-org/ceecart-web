import Link from 'next/link';
import { CheckCircle2, XCircle } from 'lucide-react';

interface CheckoutResultPageProps {
  searchParams: Promise<{
    status?: string;
    orderNumber?: string;
    txnid?: string;
    reason?: string;
  }>;
}

export default async function CheckoutResultPage({ searchParams }: CheckoutResultPageProps) {
  const params = await searchParams;
  const isSuccess = params.status === 'success';

  return (
    <main className="wrap" style={{ paddingTop: '36px', paddingBottom: '48px' }}>
      <div
        className="cc-card"
        style={{
          maxWidth: '580px',
          margin: '0 auto',
          textAlign: 'center',
          display: 'grid',
          gap: '14px',
          padding: '32px 24px',
        }}
      >
        {isSuccess ? (
          <CheckCircle2 size={52} color="var(--green)" style={{ margin: '0 auto' }} />
        ) : (
          <XCircle size={52} color="#b42318" style={{ margin: '0 auto' }} />
        )}

        <h1 style={{ margin: 0, fontSize: '26px', fontWeight: 800 }}>
          {isSuccess ? 'Order confirmed!' : 'Payment not completed'}
        </h1>

        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14.5px', lineHeight: 1.6 }}>
          {isSuccess
            ? 'Thank you for shopping with CeeCart. Your payment has been verified and your order is confirmed.'
            : params.reason || 'Your payment could not be verified or was cancelled. You can retry from your cart.'}
        </p>

        {params.orderNumber ? (
          <div
            style={{
              background: '#f6faf7',
              border: '1px solid var(--line)',
              borderRadius: '12px',
              padding: '12px 16px',
              fontSize: '14px',
            }}
          >
            <div>
              <strong>Order number:</strong> {params.orderNumber}
            </div>
            {params.txnid ? (
              <div style={{ marginTop: '4px', color: 'var(--muted)', fontSize: '13px' }}>
                Transaction ID: {params.txnid}
              </div>
            ) : null}
          </div>
        ) : null}

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '6px' }}>
          <Link href="/shop" className="cc-btn">
            Continue shopping →
          </Link>
          {!isSuccess ? (
            <Link href="/checkout" className="cc-btn outline">
              Retry checkout
            </Link>
          ) : (
            <Link href="/account" className="cc-btn outline">
              View account &amp; orders
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
