import { CURRENCY } from '@/config/constants';

/**
 * Converts a major-unit INR amount to integer minor units (paise).
 */
export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error('Invalid monetary amount');
  }
  return Math.round(rupees * CURRENCY.MINOR_UNITS_PER_MAJOR);
}

/**
 * Converts integer paise to major-unit INR string with two decimal places (for PayU).
 */
export function paiseToFixedINR(paise: number): string {
  if (!Number.isInteger(paise) || paise < 0) {
    throw new Error('Paise must be a non-negative integer');
  }
  return (paise / CURRENCY.MINOR_UNITS_PER_MAJOR).toFixed(2);
}

/**
 * Formats integer paise for display in Indian Rupees.
 */
export function formatINR(paise: number): string {
  const rupees = paise / CURRENCY.MINOR_UNITS_PER_MAJOR;
  return `${CURRENCY.SYMBOL}${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
