import 'server-only';
import crypto from 'node:crypto';
import { getServerEnv } from '@/config/env';
import { ValidationError } from '@/lib/utils/errors';

export interface PayUConfig {
  configured: boolean;
  environment: 'test' | 'live';
  checkoutUrl: string;
  verifyUrl: string;
}

const PAYU_ENDPOINTS = {
  test: {
    checkoutUrl: 'https://test.payu.in/_payment',
    verifyUrl: 'https://test.payu.in/merchant/postservice?form=2',
  },
  live: {
    checkoutUrl: 'https://secure.payu.in/_payment',
    verifyUrl: 'https://info.payu.in/merchant/postservice?form=2',
  },
} as const;

function isPlaceholderCredential(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^(your_|replace_|changeme|demo_|xxx)/i.test(trimmed);
}

/**
 * Returns sanitized PayU gateway configuration status without exposing merchant secrets.
 */
export function getPayUConfig(): PayUConfig {
  const env = getServerEnv();
  const endpoints = PAYU_ENDPOINTS[env.PAYU_ENV];
  return {
    configured:
      !isPlaceholderCredential(env.PAYU_MERCHANT_KEY) &&
      !isPlaceholderCredential(env.PAYU_MERCHANT_SALT),
    environment: env.PAYU_ENV,
    checkoutUrl: endpoints.checkoutUrl,
    verifyUrl: endpoints.verifyUrl,
  };
}

export interface PayUCheckoutPayload {
  checkoutUrl: string;
  fields: {
    key: string;
    txnid: string;
    amount: string;
    productinfo: string;
    firstname: string;
    email: string;
    phone: string;
    surl: string;
    furl: string;
    hash: string;
  };
}

/**
 * Builds a signed PayU request payload using the official SHA-512 hash specification:
 * sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
 */
export function buildSignedPayUCheckout(input: {
  txnid: string;
  amountRupees: string;
  productinfo: string;
  firstname: string;
  email: string;
  phone: string;
  surl: string;
  furl: string;
}): PayUCheckoutPayload {
  const env = getServerEnv();
  const key = env.PAYU_MERCHANT_KEY;
  const salt = env.PAYU_MERCHANT_SALT;
  if (!key || !salt || isPlaceholderCredential(key) || isPlaceholderCredential(salt)) {
    throw new ValidationError(
      'PayU merchant credentials are not configured yet. Please set your real PAYU_MERCHANT_KEY and PAYU_MERCHANT_SALT in .env.local.',
    );
  }

  const hashString = [
    key,
    input.txnid,
    input.amountRupees,
    input.productinfo,
    input.firstname,
    input.email,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    salt,
  ].join('|');

  const hash = crypto.createHash('sha512').update(hashString).digest('hex');

  return {
    checkoutUrl: PAYU_ENDPOINTS[env.PAYU_ENV].checkoutUrl,
    fields: {
      key,
      txnid: input.txnid,
      amount: input.amountRupees,
      productinfo: input.productinfo,
      firstname: input.firstname,
      email: input.email,
      phone: input.phone,
      surl: input.surl,
      furl: input.furl,
      hash,
    },
  };
}

/**
 * Verifies a PayU response hash using constant-time comparison:
 * sha512([additionalCharges|]SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key)
 */
export function verifyPayUResponseHash(params: Record<string, string>): boolean {
  const env = getServerEnv();
  const key = env.PAYU_MERCHANT_KEY;
  const salt = env.PAYU_MERCHANT_SALT;
  if (!key || !salt) return false;

  const receivedHash = (params.hash ?? '').toLowerCase();
  if (!receivedHash || receivedHash.length !== 128) return false;

  const parts = [
    salt,
    params.status ?? '',
    '',
    '',
    '',
    '',
    '',
    params.udf5 ?? '',
    params.udf4 ?? '',
    params.udf3 ?? '',
    params.udf2 ?? '',
    params.udf1 ?? '',
    params.email ?? '',
    params.firstname ?? '',
    params.productinfo ?? '',
    params.amount ?? '',
    params.txnid ?? '',
    key,
  ];

  if (params.additionalCharges) {
    parts.unshift(params.additionalCharges);
  }

  const expectedHash = crypto.createHash('sha512').update(parts.join('|')).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expectedHash, 'hex'), Buffer.from(receivedHash, 'hex'));
  } catch {
    return false;
  }
}
