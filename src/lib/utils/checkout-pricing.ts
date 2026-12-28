export const MIN_ORDER_CHECKOUT_PAISE = 39900; // ₹399.00 minimum order for checkout & free delivery

export interface PublicCheckoutConfig {
  codEnabled: boolean;
  mandatoryAdvanceEnabled: boolean;
  advanceType: 'percentage' | 'fixed';
  advanceValue: number;
  minOrderPaise: number;
  maxOrderPaise: number | null;
  shippingEnabled: boolean;
  flatRatePaise: number;
  freeShippingThresholdPaise: number;
  estimatedDaysText: string;
}

export function calculateCheckoutBreakdown(
  subtotalPaise: number,
  paymentMethod: 'online' | 'cod',
  config: PublicCheckoutConfig,
): {
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  codAdvancePaise: number;
  remainingCodPaise: number;
  payableNowPaise: number;
  codEligible: boolean;
  codIneligibleReason: string | null;
  meetsMinimumOrder: boolean;
  minimumOrderPaise: number;
  shortfallPaise: number;
} {
  const meetsMinimumOrder = subtotalPaise >= MIN_ORDER_CHECKOUT_PAISE;
  const shortfallPaise = Math.max(0, MIN_ORDER_CHECKOUT_PAISE - subtotalPaise);

  // Orders at or above ₹399 always receive free shipping/delivery
  let shippingPaise = 0;
  if (meetsMinimumOrder) {
    shippingPaise = 0;
  } else if (config.shippingEnabled && config.flatRatePaise > 0) {
    shippingPaise = config.flatRatePaise;
  }

  const totalPaise = subtotalPaise + shippingPaise;

  let codEligible = config.codEnabled;
  let codIneligibleReason: string | null = null;
  if (!config.codEnabled) {
    codIneligibleReason = 'Cash on Delivery is currently disabled by store administration.';
  } else if (config.minOrderPaise > 0 && totalPaise < config.minOrderPaise) {
    codEligible = false;
    codIneligibleReason = `COD requires a minimum order of ₹${(config.minOrderPaise / 100).toFixed(2)}.`;
  } else if (config.maxOrderPaise !== null && totalPaise > config.maxOrderPaise) {
    codEligible = false;
    codIneligibleReason = `COD is available only up to ₹${(config.maxOrderPaise / 100).toFixed(2)}.`;
  }

  if (paymentMethod === 'online') {
    return {
      subtotalPaise,
      shippingPaise,
      totalPaise,
      codAdvancePaise: 0,
      remainingCodPaise: 0,
      payableNowPaise: totalPaise,
      codEligible,
      codIneligibleReason,
      meetsMinimumOrder,
      minimumOrderPaise: MIN_ORDER_CHECKOUT_PAISE,
      shortfallPaise,
    };
  }

  let codAdvancePaise = 0;
  if (config.mandatoryAdvanceEnabled && config.advanceValue > 0) {
    if (config.advanceType === 'percentage') {
      codAdvancePaise = Math.round((totalPaise * Math.min(100, config.advanceValue)) / 100);
    } else {
      codAdvancePaise = Math.min(totalPaise, config.advanceValue * 100);
    }
  }

  const remainingCodPaise = Math.max(0, totalPaise - codAdvancePaise);
  return {
    subtotalPaise,
    shippingPaise,
    totalPaise,
    codAdvancePaise,
    remainingCodPaise,
    payableNowPaise: codAdvancePaise,
    codEligible,
    codIneligibleReason,
    meetsMinimumOrder,
    minimumOrderPaise: MIN_ORDER_CHECKOUT_PAISE,
    shortfallPaise,
  };
}
