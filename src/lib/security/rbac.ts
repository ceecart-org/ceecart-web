import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { queryOne } from '@/lib/db/query';
import { getSessionFromCookies } from '@/lib/security/session';
import { ForbiddenError, UnauthorizedError } from '@/lib/utils/errors';

export type AdminPermission =
  | '*'
  | 'analytics:read'
  | 'products:read'
  | 'products:write'
  | 'categories:write'
  | 'banners:write'
  | 'orders:read'
  | 'orders:write'
  | 'orders:refund'
  | 'orders:override_payment'
  | 'customers:read'
  | 'customers:write'
  | 'coupons:write'
  | 'settings:write'
  | 'audit:read';

export interface AuthenticatedCustomer {
  id: number;
  email: string;
  fullName: string;
  emailVerifiedAt: Date | null;
}

export interface AuthenticatedAdmin {
  id: number;
  email: string;
  fullName: string;
  roleId: number;
  roleName: string;
  permissions: AdminPermission[];
}

interface CustomerRow extends RowDataPacket {
  id: number;
  email: string;
  full_name: string;
  is_active: number;
  email_verified_at: Date | null;
}

interface AdminRow extends RowDataPacket {
  id: number;
  email: string;
  full_name: string;
  role_id: number;
  is_active: number;
  role_name: string;
  permissions_json: string | AdminPermission[];
}

/**
 * Checks whether a permission list grants a required permission.
 */
export function hasPermission(
  permissions: readonly AdminPermission[],
  required: AdminPermission,
): boolean {
  return permissions.includes('*') || permissions.includes(required);
}

/**
 * Enforces an active customer session on the server.
 */
export async function requireCustomer(): Promise<AuthenticatedCustomer> {
  const session = await getSessionFromCookies('customer');
  if (!session) {
    throw new UnauthorizedError('Customer authentication required');
  }

  const user = await queryOne<CustomerRow>(
    'SELECT id, email, full_name, is_active, email_verified_at FROM users WHERE id = ? LIMIT 1',
    [session.subjectId],
  );

  if (!user || user.is_active !== 1) {
    throw new UnauthorizedError('Customer account is inactive or unavailable');
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    emailVerifiedAt: user.email_verified_at,
  };
}

/**
 * Enforces an active admin session and optional RBAC permission on the server.
 */
export async function requireAdmin(requiredPermission?: AdminPermission): Promise<AuthenticatedAdmin> {
  const session = await getSessionFromCookies('admin');
  if (!session) {
    throw new UnauthorizedError('Admin authentication required');
  }

  const admin = await queryOne<AdminRow>(
    `SELECT a.id, a.email, a.full_name, a.role_id, a.is_active,
            r.name AS role_name, r.permissions_json
     FROM admin_users a
     INNER JOIN roles r ON r.id = a.role_id
     WHERE a.id = ?
     LIMIT 1`,
    [session.subjectId],
  );

  if (!admin || admin.is_active !== 1) {
    throw new UnauthorizedError('Admin account is inactive or unavailable');
  }

  const permissions: AdminPermission[] = Array.isArray(admin.permissions_json)
    ? admin.permissions_json
    : (JSON.parse(admin.permissions_json) as AdminPermission[]);

  if (requiredPermission && !hasPermission(permissions, requiredPermission)) {
    throw new ForbiddenError(`Missing required permission: ${requiredPermission}`);
  }

  return {
    id: admin.id,
    email: admin.email,
    fullName: admin.full_name,
    roleId: admin.role_id,
    roleName: admin.role_name,
    permissions,
  };
}
