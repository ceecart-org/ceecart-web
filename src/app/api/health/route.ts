import { NextResponse } from 'next/server';
import { getServerEnv } from '@/config/env';
import { pingDatabase } from '@/lib/db/pool';
import { getBrevoConfig } from '@/lib/integrations/brevo';
import { getCloudinaryConfig } from '@/lib/integrations/cloudinary';
import { getPayUConfig } from '@/lib/integrations/payu';
import { getTiDbConfigStatus } from '@/lib/integrations/tidb';
import { toErrorResponse } from '@/lib/utils/errors';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const env = getServerEnv();
    const tidb = getTiDbConfigStatus();
    const cloudinary = getCloudinaryConfig();
    const brevo = getBrevoConfig();
    const payu = getPayUConfig();

    const dbHealth = tidb.configured ? await pingDatabase() : { ok: false, latencyMs: 0, error: 'Not configured' };

    return NextResponse.json(
      {
        ok: true,
        service: 'ceecart',
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
        integrations: {
          tidb: {
            configured: tidb.configured,
            connected: dbHealth.ok,
            latencyMs: dbHealth.latencyMs,
            poolLimit: tidb.poolLimit,
          },
          cloudinary: { configured: cloudinary.configured },
          brevo: { configured: brevo.configured },
          payu: { configured: payu.configured, environment: payu.environment },
        },
      },
      { status: 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
