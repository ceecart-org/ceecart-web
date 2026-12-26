import path from 'path';
import mysql from 'mysql2/promise';
import { buildPoolOptionsFromEnv } from '@/lib/db/config';
import { runMigrations } from '@/lib/db/migrator';

async function main() {
  const options = buildPoolOptionsFromEnv();
  const connection = await mysql.createConnection(options);

  try {
    const migrationsDir = path.resolve(process.cwd(), 'migrations');
    const result = await runMigrations(connection, migrationsDir);
    console.log(
      `Migrations complete. Applied: ${result.applied.length} (${result.applied.join(', ') || 'none'}). Skipped: ${result.skipped.length}.`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('[CeeCart Migrate Failed]', err);
  process.exit(1);
});
