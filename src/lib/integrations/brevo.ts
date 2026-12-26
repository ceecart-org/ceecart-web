import 'server-only';
import { getServerEnv } from '@/config/env';
import { executeWrite } from '@/lib/db/query';

export const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export interface BrevoConfig {
  configured: boolean;
  senderEmail: string | null;
  senderName: string;
}

export interface TransactionalEmailInput {
  idempotencyKey: string;
  eventType: string;
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}

function isPlaceholderValue(val: string | undefined): boolean {
  if (!val) return true;
  return (
    val.startsWith('replace_with_') ||
    val.endsWith('@example.com') ||
    val.includes('placeholder')
  );
}

/**
 * Returns sanitized Brevo transactional email configuration status.
 */
export function getBrevoConfig(): BrevoConfig {
  const env = getServerEnv();
  const configured =
    !isPlaceholderValue(env.BREVO_API_KEY) && !isPlaceholderValue(env.BREVO_SENDER_EMAIL);
  return {
    configured,
    senderEmail: env.BREVO_SENDER_EMAIL ?? null,
    senderName: env.BREVO_SENDER_NAME,
  };
}

/**
 * Records an email in `email_outbox` (deduplicated by `idempotencyKey`) and attempts
 * non-blocking transactional delivery via Brevo when real credentials are configured.
 */
export async function enqueueAndSendTransactionalEmail(
  input: TransactionalEmailInput,
): Promise<{ queued: boolean; sent: boolean; skippedReason?: string }> {
  const payload = {
    toName: input.toName ?? input.toEmail,
    subject: input.subject,
    htmlContent: input.htmlContent,
    textContent: input.textContent,
  };

  const insertRes = await executeWrite(
    `INSERT IGNORE INTO email_outbox (idempotency_key, event_type, recipient_email, payload_json, status)
     VALUES (?, ?, ?, ?, 'pending')`,
    [input.idempotencyKey, input.eventType, input.toEmail, JSON.stringify(payload)],
  );

  if (insertRes.affectedRows === 0) {
    return { queued: false, sent: false, skippedReason: 'duplicate_idempotency_key' };
  }

  const outboxId = insertRes.insertId;
  const env = getServerEnv();
  const config = getBrevoConfig();

  if (!config.configured || !env.BREVO_API_KEY || !config.senderEmail) {
    return { queued: true, sent: false, skippedReason: 'brevo_not_configured' };
  }

  try {
    const response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: config.senderName, email: config.senderEmail },
        to: [{ email: input.toEmail, name: input.toName ?? input.toEmail }],
        subject: input.subject,
        htmlContent: input.htmlContent,
        textContent: input.textContent,
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (response.ok) {
      const data = (await response.json().catch(() => ({}))) as { messageId?: string };
      await executeWrite(
        "UPDATE email_outbox SET status = 'sent', attempts = attempts + 1 WHERE id = ?",
        [outboxId],
      );
      await executeWrite(
        `INSERT INTO email_logs (outbox_id, event_type, recipient_email, provider_message_id, status, http_status)
         VALUES (?, ?, ?, ?, 'sent', ?)`,
        [outboxId, input.eventType, input.toEmail, data.messageId ?? null, response.status],
      );
      return { queued: true, sent: true };
    }

    const errText = (await response.text().catch(() => '')).slice(0, 450);
    const isPermanent = response.status >= 400 && response.status < 500 && response.status !== 429;
    await executeWrite(
      `UPDATE email_outbox
       SET status = ?, attempts = attempts + 1,
           next_retry_at = IF(? = 'pending', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 5 MINUTE), NULL),
           last_error = ?
       WHERE id = ?`,
      [isPermanent ? 'failed_permanent' : 'pending', isPermanent ? 'failed_permanent' : 'pending', errText, outboxId],
    );
    await executeWrite(
      `INSERT INTO email_logs (outbox_id, event_type, recipient_email, status, http_status, error_message)
       VALUES (?, ?, ?, 'failed', ?, ?)`,
      [outboxId, input.eventType, input.toEmail, response.status, errText],
    );
    return { queued: true, sent: false, skippedReason: `brevo_http_${response.status}` };
  } catch (error) {
    const errMsg = (error instanceof Error ? error.message : 'Network error').slice(0, 450);
    await executeWrite(
      `UPDATE email_outbox
       SET attempts = attempts + 1,
           next_retry_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 5 MINUTE),
           last_error = ?
       WHERE id = ?`,
      [errMsg, outboxId],
    );
    await executeWrite(
      `INSERT INTO email_logs (outbox_id, event_type, recipient_email, status, error_message)
       VALUES (?, ?, ?, 'failed', ?)`,
      [outboxId, input.eventType, input.toEmail, errMsg],
    );
    return { queued: true, sent: false, skippedReason: 'brevo_network_error' };
  }
}
