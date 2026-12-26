import mysql from 'mysql2/promise';
import { z } from 'zod';
import { buildPoolOptionsFromEnv } from '@/lib/db/config';
import { hashPassword } from '@/lib/security/password';

const SeedAdminEnvSchema = z.object({
  ADMIN_INIT_EMAIL: z.string().trim().toLowerCase().email(),
  ADMIN_INIT_PASSWORD: z
    .string()
    .min(12, 'ADMIN_INIT_PASSWORD must be at least 12 characters long'),
  ADMIN_INIT_NAME: z.string().trim().min(2).max(120).default('Store Super Admin'),
});

/**
 * Bootstraps the initial `super_admin` role and admin user without hardcoding credentials.
 * Usage: Set ADMIN_INIT_EMAIL, ADMIN_INIT_PASSWORD (>=12 chars), ADMIN_INIT_NAME in env and run.
 */
async function main() {
  const parsed = SeedAdminEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid initial admin environment: ${issues}`);
  }

  const { ADMIN_INIT_EMAIL, ADMIN_INIT_PASSWORD, ADMIN_INIT_NAME } = parsed.data;
  const conn = await mysql.createConnection(buildPoolOptionsFromEnv());

  try {
    await conn.beginTransaction();

    await conn.execute(
      `INSERT IGNORE INTO roles (name, permissions_json)
       VALUES ('super_admin', ?)`,
      [JSON.stringify(['*'])],
    );

    const [roleRows] = await conn.execute<mysql.RowDataPacket[]>(
      "SELECT id FROM roles WHERE name = 'super_admin' LIMIT 1",
    );
    const roleId = roleRows[0]?.id as number | undefined;
    if (!roleId) {
      throw new Error('Failed to resolve super_admin role');
    }

    const [existingRows] = await conn.execute<mysql.RowDataPacket[]>(
      'SELECT id FROM admin_users WHERE email = ? LIMIT 1',
      [ADMIN_INIT_EMAIL],
    );
    if (existingRows.length > 0) {
      console.log('Admin user already exists; no changes made.');
      await conn.commit();
      return;
    }

    const passwordHash = await hashPassword(ADMIN_INIT_PASSWORD);
    const [insertRes] = await conn.execute<mysql.ResultSetHeader>(
      `INSERT INTO admin_users (email, password_hash, full_name, role_id, is_active)
       VALUES (?, ?, ?, ?, 1)`,
      [ADMIN_INIT_EMAIL, passwordHash, ADMIN_INIT_NAME, roleId],
    );

    await conn.execute(
      `INSERT INTO audit_logs (actor_type, actor_id, action, entity_type, entity_id, metadata_json)
       VALUES ('system', NULL, 'initial_admin_seeded', 'admin_user', ?, ?)`,
      [String(insertRes.insertId), JSON.stringify({ role: 'super_admin' })],
    );

    await conn.commit();
    console.log(`Initial super_admin created with id=${insertRes.insertId}.`);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[CeeCart Seed Admin Failed]', err instanceof Error ? err.message : err);
  process.exit(1);
});
