import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { getServerEnv } from '@/config/env';
import { executeWrite, queryOne } from '@/lib/db/query';
import { enqueueAndSendTransactionalEmail, getBrevoConfig } from '@/lib/integrations/brevo';

const BREVO_CONTACTS_URL = 'https://api.brevo.com/v3/contacts';

interface SubscriberRow extends RowDataPacket {
  id: number;
  status: 'subscribed' | 'unsubscribed';
}

export interface NewsletterResult {
  ok: boolean;
  code: 'SUBSCRIBED' | 'DUPLICATE' | 'SERVICE_UNAVAILABLE' | 'PROVIDER_ERROR';
  message: string;
}

/**
 * Validates and subscribes an email address to Brevo Contacts and persists the
 * subscription in TiDB. Never reports success if Brevo has not accepted it.
 */
export async function subscribeToNewsletter(rawEmail: string): Promise<NewsletterResult> {
  const email = rawEmail.trim().toLowerCase();

  const existing = await queryOne<SubscriberRow>(
    'SELECT id, status FROM newsletter_subscribers WHERE email = ? LIMIT 1',
    [email],
  );
  if (existing?.status === 'subscribed') {
    return {
      ok: false,
      code: 'DUPLICATE',
      message: 'This email address is already subscribed to our newsletter.',
    };
  }

  const brevo = getBrevoConfig();
  const env = getServerEnv();
  if (!brevo.configured || !env.BREVO_API_KEY) {
    return {
      ok: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Newsletter subscription service is not configured yet.',
    };
  }

  try {
    const response = await fetch(BREVO_CONTACTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        email,
        updateEnabled: false,
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (response.status === 201 || response.status === 204) {
      const data = (await response.json().catch(() => ({}))) as { id?: number };
      const contactId = data.id ? String(data.id) : null;
      await executeWrite(
        `INSERT INTO newsletter_subscribers (email, status, brevo_contact_id, subscribed_at, unsubscribed_at)
         VALUES (?, 'subscribed', ?, UTC_TIMESTAMP(), NULL)
         ON DUPLICATE KEY UPDATE
           status = 'subscribed',
           brevo_contact_id = COALESCE(VALUES(brevo_contact_id), brevo_contact_id),
           subscribed_at = UTC_TIMESTAMP(),
           unsubscribed_at = NULL`,
        [email, contactId],
      );
      return {
        ok: true,
        code: 'SUBSCRIBED',
        message: 'Thank you for subscribing to CeeCart updates.',
      };
    }

    const errBody = (await response.json().catch(() => ({}))) as { code?: string; message?: string };
    if (response.status === 400 && errBody.code === 'duplicate_parameter') {
      await executeWrite(
        `INSERT INTO newsletter_subscribers (email, status, subscribed_at, unsubscribed_at)
         VALUES (?, 'subscribed', UTC_TIMESTAMP(), NULL)
         ON DUPLICATE KEY UPDATE status = 'subscribed'`,
        [email],
      );
      return {
        ok: false,
        code: 'DUPLICATE',
        message: 'This email address is already subscribed to our newsletter.',
      };
    }

    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      message: 'Unable to complete newsletter subscription right now. Please try again later.',
    };
  } catch {
    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      message: 'Unable to reach newsletter service right now. Please try again later.',
    };
  }
}

export interface ContactEnquiryInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export async function submitContactEnquiry(input: ContactEnquiryInput): Promise<{
  ok: boolean;
  message: string;
}> {
  const brevo = getBrevoConfig();
  if (!brevo.configured || !brevo.senderEmail) {
    return {
      ok: false,
      message: 'Contact email service is not configured yet. Please reach out directly via support channels.',
    };
  }

  const key = `contact:${input.email.toLowerCase()}:${Date.now()}`;
  const res = await enqueueAndSendTransactionalEmail({
    idempotencyKey: key,
    eventType: 'contact_enquiry',
    toEmail: brevo.senderEmail,
    toName: brevo.senderName,
    subject: `[CeeCart Contact] ${input.subject} — ${input.name}`,
    textContent: `Name: ${input.name}\nEmail: ${input.email}\nSubject: ${input.subject}\n\n${input.message}`,
    htmlContent: `<p><strong>Name:</strong> ${escapeHtml(input.name)}</p><p><strong>Email:</strong> ${escapeHtml(input.email)}</p><p><strong>Subject:</strong> ${escapeHtml(input.subject)}</p><p>${escapeHtml(input.message).replace(/\n/g, '<br/>')}</p>`,
  });

  if (!res.sent) {
    return {
      ok: false,
      message: 'We could not deliver your message right now. Please try again later.',
    };
  }

  return {
    ok: true,
    message: 'Your enquiry has been sent. Our support team will get back to you soon.',
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
