'use client';

import React, { useState } from 'react';
import type { PublicCheckoutConfig } from '@/lib/utils/checkout-pricing';

export function AdminCheckoutSettingsForm({
  initialConfig,
}: {
  initialConfig: PublicCheckoutConfig;
}) {
  const [codEnabled, setCodEnabled] = useState(initialConfig.codEnabled);
  const [mandatoryAdvanceEnabled, setMandatoryAdvanceEnabled] = useState(
    initialConfig.mandatoryAdvanceEnabled,
  );
  const [advanceType, setAdvanceType] = useState<'percentage' | 'fixed'>(initialConfig.advanceType);
  const [advanceValue, setAdvanceValue] = useState(String(initialConfig.advanceValue));
  const [minOrderRupees, setMinOrderRupees] = useState(
    String(Math.round(initialConfig.minOrderPaise / 100)),
  );
  const [maxOrderRupees, setMaxOrderRupees] = useState(
    initialConfig.maxOrderPaise ? String(Math.round(initialConfig.maxOrderPaise / 100)) : '',
  );
  const [shippingEnabled, setShippingEnabled] = useState(initialConfig.shippingEnabled);
  const [flatRateRupees, setFlatRateRupees] = useState(
    String(Math.round(initialConfig.flatRatePaise / 100)),
  );
  const [freeThresholdRupees, setFreeThresholdRupees] = useState(
    String(Math.round(initialConfig.freeShippingThresholdPaise / 100)),
  );
  const [estimatedDaysText, setEstimatedDaysText] = useState(initialConfig.estimatedDaysText);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/checkout-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codEnabled,
          mandatoryAdvanceEnabled,
          advanceType,
          advanceValue: Number(advanceValue) || 0,
          minOrderRupees: Number(minOrderRupees) || 0,
          maxOrderRupees: maxOrderRupees.trim() ? Number(maxOrderRupees) : null,
          shippingEnabled,
          flatRateRupees: Number(flatRateRupees) || 0,
          freeShippingThresholdRupees: Number(freeThresholdRupees) || 0,
          estimatedDaysText,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setMsg({ type: 'error', text: json.error?.message ?? 'Failed to save COD & shipping settings.' });
        return;
      }
      setMsg({ type: 'success', text: 'COD advance & shipping settings saved.' });
    } catch {
      setMsg({ type: 'error', text: 'Network error while saving settings.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-card" style={{ marginTop: '20px' }}>
      <div className="adm-card-head">
        <h2>COD Advance &amp; Shipping Configuration</h2>
      </div>

      <form className="adm-form" onSubmit={(e) => void handleSave(e)}>
        <div className="adm-form-row">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: 700 }}>
            <input
              type="checkbox"
              checked={codEnabled}
              onChange={(e) => setCodEnabled(e.target.checked)}
            />
            Enable Cash on Delivery (COD)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: 700 }}>
            <input
              type="checkbox"
              checked={mandatoryAdvanceEnabled}
              onChange={(e) => setMandatoryAdvanceEnabled(e.target.checked)}
            />
            Require mandatory COD advance payment via PayU
          </label>
        </div>

        <div className="adm-form-row">
          <label className="adm-field">
            Advance calculation type
            <select
              value={advanceType}
              onChange={(e) => setAdvanceType(e.target.value as 'percentage' | 'fixed')}
            >
              <option value="percentage">Percentage of order total (%)</option>
              <option value="fixed">Fixed amount (₹)</option>
            </select>
          </label>

          <label className="adm-field">
            {advanceType === 'percentage' ? 'Advance percentage (%)' : 'Fixed advance amount (₹)'}
            <input
              type="number"
              min="0"
              max={advanceType === 'percentage' ? '100' : '100000'}
              value={advanceValue}
              onChange={(e) => setAdvanceValue(e.target.value)}
            />
          </label>
        </div>

        <div className="adm-form-row">
          <label className="adm-field">
            Min COD order amount (₹)
            <input
              type="number"
              min="0"
              value={minOrderRupees}
              onChange={(e) => setMinOrderRupees(e.target.value)}
            />
          </label>
          <label className="adm-field">
            Max COD order amount (₹, optional)
            <input
              type="number"
              min="0"
              value={maxOrderRupees}
              onChange={(e) => setMaxOrderRupees(e.target.value)}
              placeholder="No limit"
            />
          </label>
        </div>

        <div className="adm-form-row">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: 700 }}>
            <input
              type="checkbox"
              checked={shippingEnabled}
              onChange={(e) => setShippingEnabled(e.target.checked)}
            />
            Enable shipping charge
          </label>
          <label className="adm-field">
            Estimated delivery text
            <input
              value={estimatedDaysText}
              onChange={(e) => setEstimatedDaysText(e.target.value)}
              placeholder="3–5 business days"
            />
          </label>
        </div>

        <div className="adm-form-row">
          <label className="adm-field">
            Flat shipping rate (₹)
            <input
              type="number"
              min="0"
              value={flatRateRupees}
              onChange={(e) => setFlatRateRupees(e.target.value)}
            />
          </label>
          <label className="adm-field">
            Free shipping threshold (₹, 0 = none)
            <input
              type="number"
              min="0"
              value={freeThresholdRupees}
              onChange={(e) => setFreeThresholdRupees(e.target.value)}
            />
          </label>
        </div>

        {msg ? <div className={`cc-alert ${msg.type}`}>{msg.text}</div> : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="cc-btn" type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Save COD & shipping settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
