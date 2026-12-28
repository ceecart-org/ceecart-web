'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Banknote, CreditCard, Info } from 'lucide-react';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { StateSelect } from '@/components/storefront/StateSelect';
import { formatINR } from '@/lib/utils/money';
import {
  calculateCheckoutBreakdown,
  MIN_ORDER_CHECKOUT_PAISE,
  type PublicCheckoutConfig,
} from '@/lib/utils/checkout-pricing';

const FALLBACK_CONFIG: PublicCheckoutConfig = {
  codEnabled: true,
  mandatoryAdvanceEnabled: true,
  advanceType: 'percentage',
  advanceValue: 20,
  minOrderPaise: 0,
  maxOrderPaise: null,
  shippingEnabled: true,
  flatRatePaise: 0,
  freeShippingThresholdPaise: 0,
  estimatedDaysText: '3–5 business days',
};

interface PayUResponsePayload {
  checkoutUrl: string;
  fields: Record<string, string>;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, refreshCartAndWishlist } = useStorefront();
  const [config, setConfig] = useState<PublicCheckoutConfig>(FALLBACK_CONFIG);
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'cod'>('online');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [pincode, setPincode] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/storefront/checkout-config')
      .then((r) => r.json())
      .then((json: { ok?: boolean; data?: PublicCheckoutConfig }) => {
        if (json.ok && json.data) {
          setConfig(json.data);
          if (!json.data.codEnabled) {
            setPaymentMethod('online');
          }
        }
      })
      .catch(() => {});
  }, []);

  const breakdown = useMemo(
    () => calculateCheckoutBreakdown(cart.subtotalPaise, paymentMethod, config),
    [cart.subtotalPaise, paymentMethod, config],
  );

  const submitToPayU = (payu: PayUResponsePayload) => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = payu.checkoutUrl;
    for (const [k, v] of Object.entries(payu.fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = k;
      input.value = v;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/storefront/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentMethod,
          fullName,
          email,
          phone,
          pincode,
          street,
          city,
          state: stateName,
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          mode: 'payu' | 'direct_cod';
          orderNumber: string;
          payu?: PayUResponsePayload;
        };
        error?: { message?: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? 'Could not initiate checkout. Please check your details.');
        setSubmitting(false);
        return;
      }

      if (json.data.mode === 'payu' && json.data.payu) {
        submitToPayU(json.data.payu);
        return;
      }

      await refreshCartAndWishlist();
      router.push(
        `/checkout/result?status=success&orderNumber=${encodeURIComponent(json.data.orderNumber)}`,
      );
    } catch {
      setErrorMsg('Network error while starting payment. Please try again.');
      setSubmitting(false);
    }
  };

  const advanceRuleLabel =
    config.advanceType === 'percentage'
      ? `${config.advanceValue}% of order total`
      : `₹${config.advanceValue} fixed advance`;

  return (
    <main className="wrap" style={{ paddingTop: '28px', paddingBottom: '36px' }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '28px', fontWeight: 800 }}>Checkout</h1>

      {cart.items.length === 0 ? (
        <div className="cc-empty">
          <h3>Your cart is empty</h3>
          <p>Add products to your cart before proceeding to checkout.</p>
          <Link href="/shop" className="cc-btn" style={{ marginTop: '12px' }}>
            Browse products →
          </Link>
        </div>
      ) : !breakdown.meetsMinimumOrder ? (
        <div className="cc-empty">
          <h3>Minimum order {formatINR(MIN_ORDER_CHECKOUT_PAISE)} required</h3>
          <p>
            Your current cart subtotal is <strong>{formatINR(cart.subtotalPaise)}</strong>. Add{' '}
            <strong>{formatINR(breakdown.shortfallPaise)}</strong> more to unlock checkout &amp;
            free delivery.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '14px' }}>
            <Link href="/shop" className="cc-btn">
              Add more products →
            </Link>
            <Link href="/cart" className="cc-btn outline">
              View cart
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleCheckoutSubmit(e)}
          className="cc-checkout-layout"
        >
          <div className="cc-card" style={{ display: 'grid', gap: '16px' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
              Delivery &amp; contact details
            </h2>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14px' }}>
              Guest checkout and customer account checkout are both supported.
            </p>

            <div className="cc-contactform">
              <label>
                Full name *
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Recipient full name"
                  autoComplete="name"
                />
              </label>
              <label>
                Phone number *
                <input
                  type="tel"
                  required
                  pattern="\d{10}"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  autoComplete="tel"
                />
              </label>
              <label className="wide">
                Email address (Optional)
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
                <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--muted)' }}>
                  Enter your email address to receive order confirmation and delivery updates.
                </span>
              </label>
              <label className="wide">
                Street address *
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="House / Flat, Building, Street"
                  autoComplete="street-address"
                />
              </label>
              <label>
                PIN code *
                <input
                  type="text"
                  required
                  pattern="\d{6}"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="6-digit PIN code"
                  autoComplete="postal-code"
                />
              </label>
              <label>
                District *
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Enter your district"
                  autoComplete="address-level2"
                />
              </label>
              <label className="wide">
                State *
                <StateSelect value={stateName} onChange={setStateName} required />
              </label>
            </div>
          </div>

          <aside className="cc-card" style={{ display: 'grid', gap: '14px' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Order summary</h2>
            <div style={{ display: 'grid', gap: '10px' }}>
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '12px',
                    fontSize: '14px',
                    borderBottom: '1px solid var(--line)',
                    paddingBottom: '8px',
                  }}
                >
                  <span>
                    {item.name}
                    {item.variantAttributes && Object.keys(item.variantAttributes).length > 0
                      ? ` (${Object.values(item.variantAttributes).join(' / ')})`
                      : ''}{' '}
                    × {item.quantity}
                  </span>
                  <strong>{formatINR(item.lineTotalPaise)}</strong>
                </div>
              ))}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '14px',
                  color: 'var(--muted)',
                }}
              >
                <span>Shipping ({config.estimatedDaysText})</span>
                <span>{breakdown.shippingPaise > 0 ? formatINR(breakdown.shippingPaise) : 'Free'}</span>
              </div>
            </div>

            <div className="cc-total" style={{ margin: 0 }}>
              <span>Order total</span>
              <span>{formatINR(breakdown.totalPaise)}</span>
            </div>

            <div style={{ display: 'grid', gap: '8px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink)' }}>
                Select payment method
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('online')}
                  className={paymentMethod === 'online' ? 'cc-btn' : 'cc-btn outline'}
                  style={{ width: '100%', padding: '10px 12px', fontSize: '13px' }}
                >
                  <CreditCard size={16} />
                  Online Pay
                </button>
                <button
                  type="button"
                  disabled={!config.codEnabled}
                  onClick={() => setPaymentMethod('cod')}
                  className={paymentMethod === 'cod' ? 'cc-btn' : 'cc-btn outline'}
                  style={{ width: '100%', padding: '10px 12px', fontSize: '13px' }}
                >
                  <Banknote size={16} />
                  COD
                </button>
              </div>
            </div>

            {paymentMethod === 'cod' ? (
              <div
                className="cc-alert success"
                style={{ display: 'grid', gap: '6px', fontSize: '13px', lineHeight: 1.5 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 700 }}>
                  <Info size={16} />
                  <span>COD Advance Payment Required</span>
                </div>
                {!breakdown.codEligible ? (
                  <span>{breakdown.codIneligibleReason}</span>
                ) : config.mandatoryAdvanceEnabled && breakdown.codAdvancePaise > 0 ? (
                  <>
                    <span>
                      Cash on Delivery requires a mandatory advance payment of{' '}
                      <strong>{advanceRuleLabel}</strong> configured by store admin, payable online
                      via PayU before confirmation.
                    </span>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        borderTop: '1px solid rgba(19, 80, 41, 0.16)',
                        paddingTop: '6px',
                        marginTop: '2px',
                      }}
                    >
                      <span>Pay now via PayU:</span>
                      <strong>{formatINR(breakdown.codAdvancePaise)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Remaining COD on delivery:</span>
                      <strong>{formatINR(breakdown.remainingCodPaise)}</strong>
                    </div>
                  </>
                ) : (
                  <span>Pay {formatINR(breakdown.totalPaise)} in cash on delivery.</span>
                )}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--muted)' }}>
                Pay {formatINR(breakdown.totalPaise)} securely via UPI, Credit/Debit Card, or Net
                Banking on PayU.
              </p>
            )}

            {errorMsg ? <div className="cc-alert error">{errorMsg}</div> : null}

            <button
              type="submit"
              className="cc-btn"
              style={{ width: '100%' }}
              disabled={submitting || (paymentMethod === 'cod' && !breakdown.codEligible)}
            >
              {submitting
                ? 'Redirecting to PayU...'
                : paymentMethod === 'cod'
                  ? breakdown.payableNowPaise > 0
                    ? `Pay ${formatINR(breakdown.payableNowPaise)} Advance via PayU →`
                    : 'Confirm COD order →'
                  : `Pay ${formatINR(breakdown.payableNowPaise)} via PayU →`}
            </button>

            <Link href="/cart" className="cc-btn outline" style={{ width: '100%' }}>
              ← Edit cart
            </Link>
          </aside>
        </form>
      )}
    </main>
  );
}
