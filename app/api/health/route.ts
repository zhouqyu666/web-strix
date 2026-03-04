import { checkDatabaseHealth } from '../../../lib/db/client.ts';
import { checkDockerAvailable } from '../../../lib/security/docker-check.ts';
import { getMetricsSnapshot } from '../../../lib/observability/metrics.ts';
import { getOrCreateTraceId, withTraceHeaders } from '../../../lib/observability/trace.ts';

const APP_VERSION = process.env.APP_VERSION ?? '0.1.0';
const STRIX_BIN = process.env.STRIX_BIN ?? 'strix';
const HEALTH_REQUIRE_DOCKER = process.env.HEALTH_REQUIRE_DOCKER === 'true';

export async function GET(request: Request) {
  const traceId = getOrCreateTraceId(request);
  const db = checkDatabaseHealth();
  const docker = checkDockerAvailable();
  const metrics = getMetricsSnapshot();

  const payload = {
    ok: db.ok && (!HEALTH_REQUIRE_DOCKER || docker.ok),
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    checks: {
      database: db,
      docker: {
        ...docker,
        required: HEALTH_REQUIRE_DOCKER,
      },
      runner: {
        ok: Boolean(STRIX_BIN),
        bin: STRIX_BIN,
      },
    },
    metrics,
  };

  return Response.json(payload, withTraceHeaders({ status: payload.ok ? 200 : 503 }, traceId));
}
