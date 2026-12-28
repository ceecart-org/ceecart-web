import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { executeWrite, queryOne } from '@/lib/db/query';
import {
  calculateCheckoutBreakdown,
  MIN_ORDER_CHECKOUT_PAISE,
  type PublicCheckoutConfig,
} from '@/lib/utils/checkout-pricing';

export { calculateCheckoutBreakdown, type PublicCheckoutConfig };

interface CodSettingsRow extends RowDataPacket {
  id: number;
  is_enabled: number;
  mandatory_advance_enabled: number;
  advance_type: 'percentage' | 'fixed';
  advance_value: number;
  min_order_paise: number;
  max_order_paise: number | null;
}

interface ShippingSettingsRow extends RowDataPacket {
  id: number;
  is_enabled: number;
  flat_rate_paise: number;
  free_shipping_threshold_paise: number;
  estimated_days_text: string;
}

const DEFAULT_CONFIG: PublicCheckoutConfig = {
  codEnabled: true,
  mandatoryAdvanceEnabled: true,
  advanceType: 'percentage',
  advanceValue: 20,
  minOrderPaise: 0,
  maxOrderPaise: null,
  shippingEnabled: true,
  flatRatePaise: 0,
  freeShippingThresholdPaise: MIN_ORDER_CHECKOUT_PAISE,
  estimatedDaysText: '3–5 business days',
};

export async function getCheckoutConfig(): Promise<PublicCheckoutConfig> {
  const [cod, ship] = await Promise.all([
    queryOne<CodSettingsRow>('SELECT * FROM cod_settings WHERE id = 1 LIMIT 1').catch(() => null),
    queryOne<ShippingSettingsRow>('SELECT * FROM shipping_settings WHERE id = 1 LIMIT 1').catch(() => null),
  ]);

  return {
    codEnabled: cod ? cod.is_enabled === 1 : DEFAULT_CONFIG.codEnabled,
    mandatoryAdvanceEnabled: cod
      ? cod.mandatory_advance_enabled === 1
      : DEFAULT_CONFIG.mandatoryAdvanceEnabled,
    advanceType: cod?.advance_type ?? DEFAULT_CONFIG.advanceType,
    advanceValue: cod ? Number(cod.advance_value) : DEFAULT_CONFIG.advanceValue,
    minOrderPaise: cod ? Number(cod.min_order_paise) : DEFAULT_CONFIG.minOrderPaise,
    maxOrderPaise: cod?.max_order_paise != null ? Number(cod.max_order_paise) : DEFAULT_CONFIG.maxOrderPaise,
    shippingEnabled: ship ? ship.is_enabled === 1 : DEFAULT_CONFIG.shippingEnabled,
    flatRatePaise: ship ? Number(ship.flat_rate_paise) : DEFAULT_CONFIG.flatRatePaise,
    freeShippingThresholdPaise: ship
      ? Number(ship.free_shipping_threshold_paise)
      : DEFAULT_CONFIG.freeShippingThresholdPaise,
    estimatedDaysText: ship?.estimated_days_text ?? DEFAULT_CONFIG.estimatedDaysText,
  };
}

export async function saveCheckoutConfig(input: {
  codEnabled: boolean;
  mandatoryAdvanceEnabled: boolean;
  advanceType: 'percentage' | 'fixed';
  advanceValue: number;
  minOrderRupees: number;
  maxOrderRupees: number | null;
  shippingEnabled: boolean;
  flatRateRupees: number;
  freeShippingThresholdRupees: number;
  estimatedDaysText: string;
}): Promise<PublicCheckoutConfig> {
  const minOrderPaise = Math.max(0, Math.round(input.minOrderRupees * 100));
  const maxOrderPaise =
    input.maxOrderRupees != null && input.maxOrderRupees > 0
      ? Math.round(input.maxOrderRupees * 100)
      : null;
  const flatRatePaise = Math.max(0, Math.round(input.flatRateRupees * 100));
  const freeThresholdPaise = Math.max(0, Math.round(input.freeShippingThresholdRupees * 100));

  await executeWrite(
    `INSERT INTO cod_settings (
       id, is_enabled, mandatory_advance_enabled, advance_type, advance_value, min_order_paise, max_order_paise
     ) VALUES (1, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       is_enabled = VALUES(is_enabled),
       mandatory_advance_enabled = VALUES(mandatory_advance_enabled),
       advance_type = VALUES(advance_type),
       advance_value = VALUES(advance_value),
       min_order_paise = VALUES(min_order_paise),
       max_order_paise = VALUES(max_order_paise)`,
    [
      input.codEnabled ? 1 : 0,
      input.mandatoryAdvanceEnabled ? 1 : 0,
      input.advanceType,
      Math.max(0, Math.round(input.advanceValue)),
      minOrderPaise,
      maxOrderPaise,
    ],
  );

  await executeWrite(
    `INSERT INTO shipping_settings (
       id, is_enabled, flat_rate_paise, free_shipping_threshold_paise, estimated_days_text
     ) VALUES (1, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       is_enabled = VALUES(is_enabled),
       flat_rate_paise = VALUES(flat_rate_paise),
       free_shipping_threshold_paise = VALUES(free_shipping_threshold_paise),
       estimated_days_text = VALUES(estimated_days_text)`,
    [
      input.shippingEnabled ? 1 : 0,
      flatRatePaise,
      freeThresholdPaise,
      input.estimatedDaysText.trim() || '3–5 business days',
    ],
  );

  return getCheckoutConfig();
}
