import 'server-only';
import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { getServerEnv } from '@/config/env';
import { executeWrite, queryOne } from '@/lib/db/query';
import { withTransaction } from '@/lib/db/transaction';
import { enqueueAndSendTransactionalEmail } from '@/lib/integrations/brevo';
import { hashPassword, verifyPassword } from '@/lib/security/password';
import {
  createSession,
  revokeAllSubjectSessions,
  revokeSessionByToken,
} from '@/lib/security/session';
import { generateSecureToken, hashToken } from '@/lib/security/tokens';
import { recordAuditLog } from '@/lib/services/audit-service';
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from '@/lib/utils/errors';

interface UserAuthRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  is_active: number;
  email_verified_at: Date | null;
}

interface AdminAuthRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role_id: number;
  is_active: number;
  role_name: string;
}

interface TokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  expires_at: Date;
  used_at: Date | null;
}

const VERIFY_EMAIL_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const PASSWORD_RESET_TTL_MS = 1000 * 60 * 60; // 1 hour

export async function registerCustomer(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}): Promise<{ userId: number; email: string; fullName: string }> {
  const existing = await queryOne<RowDataPacket>(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [input.email],
  );
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const rawVerifyToken = generateSecureToken(32);
  const verifyTokenHash = hashToken(rawVerifyToken);
  const expiresAt = new Date(Date.now() + VERIFY_EMAIL_TTL_MS);

  const userId = await withTransaction(async (conn) => {
    const [res] = await conn.execute<
      import('mysql2/promise').ResultSetHeader
    >(
      `INSERT INTO users (email, password_hash, full_name, phone, is_active)
       VALUES (?, ?, ?, ?, 1)`,
      [input.email, passwordHash, input.fullName, input.phone ?? null],
    );
    const createdId = res.insertId;

    await conn.execute(
      `INSERT INTO email_verifications (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`,
      [createdId, verifyTokenHash, expiresAt],
    );

    return createdId;
  });

  const appUrl = getServerEnv().APP_URL;
  const verifyUrl = `${appUrl}/verify-email?token=${rawVerifyToken}`;

  await enqueueAndSendTransactionalEmail({
    idempotencyKey: `customer_verify_email:${userId}:${verifyTokenHash.slice(0, 16)}`,
    eventType: 'customer_email_verification',
    toEmail: input.email,
    toName: input.fullName,
    subject: 'Verify your CeeCart email address',
    htmlContent: `<p>Hello ${input.fullName},</p><p>Verify your email by visiting: <a href="${verifyUrl}">${verifyUrl}</a></p><p>This link expires in 24 hours.</p>`,
    textContent: `Hello ${input.fullName}, verify your email at: ${verifyUrl} (expires in 24 hours).`,
  });

  return { userId, email: input.email, fullName: input.fullName };
}

export async function verifyCustomerEmail(rawToken: string): Promise<{ userId: number }> {
  const tokenHash = hashToken(rawToken);

  return withTransaction(async (conn) => {
    const [rows] = await conn.execute<TokenRow[]>(
      `SELECT id, user_id, expires_at, used_at
       FROM email_verifications
       WHERE token_hash = ?
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );
    const record = rows[0];
    if (!record || record.used_at !== null || new Date(record.expires_at).getTime() <= Date.now()) {
      throw new ValidationError('Invalid or expired email verification token');
    }

    await conn.execute(
      'UPDATE email_verifications SET used_at = UTC_TIMESTAMP() WHERE id = ?',
      [record.id],
    );
    await conn.execute(
      'UPDATE users SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP()) WHERE id = ?',
      [record.user_id],
    );

    return { userId: record.user_id };
  });
}

export async function loginCustomer(input: {
  email: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  previousToken?: string | null;
}): Promise<{
  user: { id: number; email: string; fullName: string; emailVerified: boolean };
  session: { rawToken: string; expiresAt: Date };
}> {
  const user = await queryOne<UserAuthRow>(
    'SELECT id, email, password_hash, full_name, is_active, email_verified_at FROM users WHERE email = ? LIMIT 1',
    [input.email],
  );

  if (!user || !(await verifyPassword(user.password_hash, input.password))) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (user.is_active !== 1) {
    throw new ForbiddenError('Account is deactivated');
  }

  const session = await createSession({
    subjectType: 'customer',
    subjectId: user.id,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    previousToken: input.previousToken,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      emailVerified: user.email_verified_at !== null,
    },
    session,
  };
}

export async function requestCustomerPasswordReset(email: string): Promise<void> {
  const user = await queryOne<UserAuthRow>(
    'SELECT id, email, full_name, is_active FROM users WHERE email = ? LIMIT 1',
    [email],
  );

  // Anti-enumeration: silently return if user does not exist or is inactive
  if (!user || user.is_active !== 1) {
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await executeWrite(
    `INSERT INTO password_resets (user_type, user_id, token_hash, expires_at)
     VALUES ('customer', ?, ?, ?)`,
    [user.id, tokenHash, expiresAt],
  );

  const appUrl = getServerEnv().APP_URL;
  const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

  await enqueueAndSendTransactionalEmail({
    idempotencyKey: `customer_pw_reset:${user.id}:${tokenHash.slice(0, 16)}`,
    eventType: 'customer_password_reset',
    toEmail: user.email,
    toName: user.full_name,
    subject: 'Reset your CeeCart password',
    htmlContent: `<p>Hello ${user.full_name},</p><p>Reset your password here: <a href="${resetUrl}">${resetUrl}</a></p><p>This link expires in 1 hour.</p>`,
    textContent: `Hello ${user.full_name}, reset your password at: ${resetUrl} (expires in 1 hour).`,
  });
}

export async function resetCustomerPassword(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const newHash = await hashPassword(newPassword);

  const userId = await withTransaction(async (conn) => {
    const [rows] = await conn.execute<TokenRow[]>(
      `SELECT id, user_id, expires_at, used_at
       FROM password_resets
       WHERE token_hash = ? AND user_type = 'customer'
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );
    const record = rows[0];
    if (!record || record.used_at !== null || new Date(record.expires_at).getTime() <= Date.now()) {
      throw new ValidationError('Invalid or expired password reset token');
    }

    await conn.execute(
      'UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE id = ?',
      [record.id],
    );
    await conn.execute(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [newHash, record.user_id],
    );

    return record.user_id;
  });

  await revokeAllSubjectSessions('customer', userId);
}

const OTP_RESET_TTL_MS = 10 * 60 * 1000; // 10 minutes

export async function requestCustomerPasswordResetOtp(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await queryOne<UserAuthRow>(
    'SELECT id, email, full_name, is_active FROM users WHERE email = ? LIMIT 1',
    [normalizedEmail],
  );

  // Anti-enumeration: silently return if user does not exist or is inactive
  if (!user || user.is_active !== 1) {
    return;
  }

  // Invalidate any prior unused reset OTPs/tokens for this customer
  await executeWrite(
    `UPDATE password_resets
     SET used_at = UTC_TIMESTAMP()
     WHERE user_type = 'customer' AND user_id = ? AND used_at IS NULL`,
    [user.id],
  );

  const otp = String(crypto.randomInt(100000, 1000000));
  const tokenHash = hashToken(`${normalizedEmail}:${otp}`);
  const expiresAt = new Date(Date.now() + OTP_RESET_TTL_MS);

  await executeWrite(
    `INSERT INTO password_resets (user_type, user_id, token_hash, expires_at)
     VALUES ('customer', ?, ?, ?)`,
    [user.id, tokenHash, expiresAt],
  );

  await enqueueAndSendTransactionalEmail({
    idempotencyKey: `customer_pw_otp:${user.id}:${tokenHash.slice(0, 16)}`,
    eventType: 'customer_password_reset_otp',
    toEmail: user.email,
    toName: user.full_name,
    subject: 'Your CeeCart Password Reset OTP',
    htmlContent: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e5ebe6;border-radius:14px;">
        <h2 style="margin:0 0 8px;color:#135029;">CeeCart Password Reset</h2>
        <p style="margin:0 0 16px;color:#3f4f45;font-size:14px;">Hello ${user.full_name}, use the 6-digit verification code below to reset your CeeCart account password:</p>
        <div style="font-size:28px;font-weight:800;letter-spacing:6px;text-align:center;padding:14px 20px;background:#f3f9f5;border:1px solid #cfe3d5;border-radius:10px;color:#0d3a20;margin-bottom:16px;">
          ${otp}
        </div>
        <p style="margin:0;color:#6b7a70;font-size:12.5px;">This OTP expires in 10 minutes. If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `,
    textContent: `Hello ${user.full_name}, your CeeCart password reset OTP is ${otp}. It expires in 10 minutes.`,
  });
}

export async function resetCustomerPasswordWithOtp(
  email: string,
  otp: string,
  newPassword: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanOtp = otp.trim();
  const tokenHash = hashToken(`${normalizedEmail}:${cleanOtp}`);
  const newHash = await hashPassword(newPassword);

  const userId = await withTransaction(async (conn) => {
    const [rows] = await conn.execute<TokenRow[]>(
      `SELECT id, user_id, expires_at, used_at
       FROM password_resets
       WHERE token_hash = ? AND user_type = 'customer'
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );
    const record = rows[0];
    if (!record || record.used_at !== null || new Date(record.expires_at).getTime() <= Date.now()) {
      throw new ValidationError('Invalid or expired OTP code. Please request a new OTP.');
    }

    await conn.execute(
      'UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE id = ?',
      [record.id],
    );
    await conn.execute(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [newHash, record.user_id],
    );

    return record.user_id;
  });

  await revokeAllSubjectSessions('customer', userId);
}

export async function claimVerifiedGuestOrders(userId: number): Promise<{ claimedCount: number }> {
  const user = await queryOne<UserAuthRow>(
    'SELECT id, email, email_verified_at, is_active FROM users WHERE id = ? LIMIT 1',
    [userId],
  );

  if (!user || user.is_active !== 1) {
    throw new UnauthorizedError('Customer account unavailable');
  }
  if (!user.email_verified_at) {
    throw new ForbiddenError('Email must be verified before claiming guest orders');
  }

  const result = await executeWrite(
    `UPDATE orders
     SET user_id = ?, is_guest = 0
     WHERE user_id IS NULL AND is_guest = 1 AND LOWER(guest_email) = ?`,
    [user.id, user.email.toLowerCase()],
  );

  if (result.affectedRows > 0) {
    await recordAuditLog({
      actorType: 'system',
      action: 'customer_claimed_guest_orders',
      entityType: 'user',
      entityId: String(user.id),
      metadata: { claimedCount: result.affectedRows },
    });
  }

  return { claimedCount: result.affectedRows };
}

export async function loginAdmin(input: {
  email: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  previousToken?: string | null;
}): Promise<{
  admin: { id: number; email: string; fullName: string; roleName: string };
  session: { rawToken: string; expiresAt: Date };
}> {
  const admin = await queryOne<AdminAuthRow>(
    `SELECT a.id, a.email, a.password_hash, a.full_name, a.role_id, a.is_active,
            r.name AS role_name
     FROM admin_users a
     INNER JOIN roles r ON r.id = a.role_id
     WHERE a.email = ?
     LIMIT 1`,
    [input.email],
  );

  if (!admin || !(await verifyPassword(admin.password_hash, input.password))) {
    await recordAuditLog({
      actorType: 'admin',
      actorId: admin?.id ?? null,
      action: 'admin_login_failed',
      entityType: 'admin_user',
      entityId: admin ? String(admin.id) : input.email,
      metadata: { reason: 'invalid_credentials' },
      ipAddress: input.ipAddress,
    });
    throw new UnauthorizedError('Invalid admin credentials');
  }

  if (admin.is_active !== 1) {
    await recordAuditLog({
      actorType: 'admin',
      actorId: admin.id,
      action: 'admin_login_blocked',
      entityType: 'admin_user',
      entityId: String(admin.id),
      metadata: { reason: 'inactive_account' },
      ipAddress: input.ipAddress,
    });
    throw new ForbiddenError('Admin account is deactivated');
  }

  const session = await createSession({
    subjectType: 'admin',
    subjectId: admin.id,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    previousToken: input.previousToken,
  });

  await executeWrite('UPDATE admin_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [
    admin.id,
  ]);

  await recordAuditLog({
    actorType: 'admin',
    actorId: admin.id,
    action: 'admin_login_success',
    entityType: 'admin_user',
    entityId: String(admin.id),
    ipAddress: input.ipAddress,
  });

  return {
    admin: {
      id: admin.id,
      email: admin.email,
      fullName: admin.full_name,
      roleName: admin.role_name,
    },
    session,
  };
}

export async function logoutAdmin(input: {
  rawToken: string;
  adminId?: number | null;
  ipAddress?: string | null;
}): Promise<void> {
  await revokeSessionByToken(input.rawToken, 'admin');
  if (input.adminId) {
    await recordAuditLog({
      actorType: 'admin',
      actorId: input.adminId,
      action: 'admin_logout',
      entityType: 'admin_user',
      entityId: String(input.adminId),
      ipAddress: input.ipAddress,
    });
  }
}
