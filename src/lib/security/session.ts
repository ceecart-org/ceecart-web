import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { cookies } from 'next/headers';
import { getServerEnv } from '@/config/env';
import { executeWrite, queryOne } from '@/lib/db/query';
import { generateSecureToken, hashToken } from '@/lib/security/tokens';

export type SubjectType = 'customer' | 'admin';

export const CUSTOMER_SESSION_COOKIE = 'ceecart_cust_sid';
export const ADMIN_SESSION_COOKIE = 'ceecart_admin_sid';

const CUSTOMER_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

interface SessionRow extends RowDataPacket {
  id: number;
  subject_type: SubjectType;
  subject_id: number;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface CreateSessionInput {
  subjectType: SubjectType;
  subjectId: number;
  ipAddress?: string | null;
  userAgent?: string | null;
  previousToken?: string | null;
}

export interface ActiveSession {
  sessionId: number;
  subjectType: SubjectType;
  subjectId: number;
}

export function getSessionCookieName(subjectType: SubjectType): string {
  return subjectType === 'admin' ? ADMIN_SESSION_COOKIE : CUSTOMER_SESSION_COOKIE;
}

export function getSessionTtlMs(subjectType: SubjectType): number {
  return subjectType === 'admin' ? ADMIN_SESSION_TTL_MS : CUSTOMER_SESSION_TTL_MS;
}

/**
 * Builds secure HTTP-only cookie attributes.
 */
export function buildSessionCookieOptions(subjectType: SubjectType, expiresAt: Date) {
  const env = getServerEnv();
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    expires: expiresAt,
  };
}

/**
 * Creates a new DB-backed session with a fresh random token (mitigating session fixation)
 * and revokes any previous session token passed in.
 */
export async function createSession(input: CreateSessionInput): Promise<{
  rawToken: string;
  expiresAt: Date;
}> {
  if (input.previousToken) {
    await revokeSessionByToken(input.previousToken, input.subjectType);
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + getSessionTtlMs(input.subjectType));

  await executeWrite(
    `INSERT INTO auth_sessions (session_token_hash, subject_type, subject_id, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      tokenHash,
      input.subjectType,
      input.subjectId,
      input.ipAddress ?? null,
      input.userAgent ? input.userAgent.slice(0, 500) : null,
      expiresAt,
    ],
  );

  return { rawToken, expiresAt };
}

/**
 * Validates a raw session token against TiDB (`revoked_at IS NULL` and not expired).
 */
export async function validateSessionToken(
  rawToken: string | undefined | null,
  expectedType: SubjectType,
): Promise<ActiveSession | null> {
  if (!rawToken || rawToken.length < 32) return null;

  const tokenHash = hashToken(rawToken);
  const row = await queryOne<SessionRow>(
    `SELECT id, subject_type, subject_id, expires_at, revoked_at
     FROM auth_sessions
     WHERE session_token_hash = ? AND subject_type = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()
     LIMIT 1`,
    [tokenHash, expectedType],
  );

  if (!row) return null;
  return {
    sessionId: row.id,
    subjectType: row.subject_type,
    subjectId: row.subject_id,
  };
}

/**
 * Revokes a single session by its raw token.
 */
export async function revokeSessionByToken(
  rawToken: string,
  subjectType: SubjectType,
): Promise<void> {
  const tokenHash = hashToken(rawToken);
  await executeWrite(
    `UPDATE auth_sessions
     SET revoked_at = UTC_TIMESTAMP()
     WHERE session_token_hash = ? AND subject_type = ? AND revoked_at IS NULL`,
    [tokenHash, subjectType],
  );
}

/**
 * Revokes all active sessions for a customer or admin (e.g. on password reset).
 */
export async function revokeAllSubjectSessions(
  subjectType: SubjectType,
  subjectId: number,
): Promise<void> {
  await executeWrite(
    `UPDATE auth_sessions
     SET revoked_at = UTC_TIMESTAMP()
     WHERE subject_type = ? AND subject_id = ? AND revoked_at IS NULL`,
    [subjectType, subjectId],
  );
}

/**
 * Reads and validates the active session from Next.js request cookies.
 */
export async function getSessionFromCookies(
  subjectType: SubjectType,
): Promise<ActiveSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(getSessionCookieName(subjectType))?.value;
  return validateSessionToken(rawToken, subjectType);
}
