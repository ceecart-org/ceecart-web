import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeWrite, queryOne } from '@/lib/db/query';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { hashPassword, verifyPassword } from '@/lib/security/password';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { requireAdmin } from '@/lib/security/rbac';
import { recordAuditLog } from '@/lib/services/audit-service';
import { ConflictError, UnauthorizedError, toErrorResponse } from '@/lib/utils/errors';

const UpdateAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().toLowerCase().email('Valid email address is required'),
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(12, 'New password must be at least 12 characters')
    .max(128)
    .optional()
    .or(z.literal('')),
});

interface AdminAuthRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string;
}

export async function PATCH(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin();
    const ip = getClientIp(request);
    checkRateLimit({
      key: `admin:settings:${ip}:${admin.id}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    const body = UpdateAdminSchema.parse(await request.json());

    const row = await queryOne<AdminAuthRow>(
      'SELECT id, email, password_hash FROM admin_users WHERE id = ? AND is_active = 1 LIMIT 1',
      [admin.id],
    );
    if (!row) {
      throw new UnauthorizedError('Admin account unavailable');
    }

    const valid = await verifyPassword(row.password_hash, body.currentPassword);
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    if (body.email !== row.email) {
      const conflict = await queryOne<RowDataPacket>(
        'SELECT id FROM admin_users WHERE email = ? AND id != ? LIMIT 1',
        [body.email, admin.id],
      );
      if (conflict) {
        throw new ConflictError('Another admin account already uses this email');
      }
    }

    const changingPassword = Boolean(body.newPassword && body.newPassword.length > 0);
    const nextHash = changingPassword
      ? await hashPassword(body.newPassword!)
      : row.password_hash;

    await executeWrite(
      'UPDATE admin_users SET full_name = ?, email = ?, password_hash = ? WHERE id = ?',
      [body.fullName, body.email, nextHash, admin.id],
    );

    if (changingPassword || body.email !== row.email) {
      await executeWrite(
        "UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE subject_type = 'admin' AND subject_id = ? AND revoked_at IS NULL",
        [admin.id],
      );
    }

    await recordAuditLog({
      actorType: 'admin',
      actorId: admin.id,
      action: 'admin_credentials_updated',
      entityType: 'admin_user',
      entityId: String(admin.id),
      metadata: {
        emailChanged: body.email !== row.email,
        passwordChanged: changingPassword,
      },
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        ok: true,
        reauthRequired: changingPassword || body.email !== row.email,
        message:
          changingPassword || body.email !== row.email
            ? 'Credentials updated. Please sign in again with your new details.'
            : 'Profile updated.',
      },
      { status: 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
