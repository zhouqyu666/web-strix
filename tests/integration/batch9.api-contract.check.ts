import { getDb } from '../../lib/db/client.ts';
import { ensureMigrationsApplied } from '../../lib/runner/job-service.ts';
import { GET as listModelConfigsRoute, POST as createModelConfigRoute } from '../../app/api/model-configs/route.ts';
import { PATCH as activateModelConfigRoute } from '../../app/api/model-configs/[id]/activate/route.ts';
import { GET as listScanJobsRoute, POST as createScanJobRoute } from '../../app/api/scan-jobs/route.ts';
import { GET as getScanJobRoute } from '../../app/api/scan-jobs/[id]/route.ts';
import { GET as getScanReportRoute } from '../../app/api/scan-jobs/[id]/report/route.ts';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function ensureModelConfigTable(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS model_configs (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      model_name TEXT NOT NULL,
      auth_type TEXT NOT NULL,
      secret_ref TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

function resetTables(): void {
  const db = getDb();
  db.exec('DELETE FROM scan_reports;');
  db.exec('DELETE FROM scan_jobs;');
  db.exec('DELETE FROM model_configs;');
}

async function testModelConfigContracts(): Promise<void> {
  const traceId = 'trc_batch9_model';

  const invalidJsonRes = await createModelConfigRoute(
    new Request('http://localhost/api/model-configs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-trace-id': traceId,
      },
      body: '{not-json}',
    }),
  );
  assert(invalidJsonRes.status === 400, 'model config invalid json should return 400');
  assert(invalidJsonRes.headers.get('x-trace-id') === traceId, 'model config invalid json should preserve x-trace-id');
  const invalidJsonBody = (await invalidJsonRes.json()) as { error: { code: string; message: string } };
  assert(invalidJsonBody.error.code === 'INVALID_ARGUMENT', 'invalid json code should be INVALID_ARGUMENT');

  const missingProviderRes = await createModelConfigRoute(
    new Request('http://localhost/api/model-configs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-trace-id': traceId,
      },
      body: JSON.stringify({
        model_name: 'gpt-4.1',
        auth_type: 'api_key',
        secret_value: 'sk-test-12345',
      }),
    }),
  );
  assert(missingProviderRes.status === 400, 'model config missing provider should return 400');
  const missingProviderBody = (await missingProviderRes.json()) as {
    error: { code: string; details?: { field?: string } };
  };
  assert(missingProviderBody.error.code === 'INVALID_ARGUMENT', 'missing provider code should be INVALID_ARGUMENT');
  assert(missingProviderBody.error.details?.field === 'provider', 'missing provider field should be provider');

  const createRes = await createModelConfigRoute(
    new Request('http://localhost/api/model-configs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-trace-id': traceId,
      },
      body: JSON.stringify({
        provider: 'openai',
        model_name: 'gpt-4.1',
        auth_type: 'api_key',
        secret_value: 'sk-test-12345',
        is_active: true,
      }),
    }),
  );
  assert(createRes.status === 201, 'model config create should return 201');
  assert(createRes.headers.get('x-trace-id') === traceId, 'model config create should preserve x-trace-id');
  const created = (await createRes.json()) as { id: string; secret_masked: string; is_active: boolean };
  assert(Boolean(created.id), 'model config id should exist');
  assert(created.secret_masked !== 'sk-test-12345', 'model config secret should be masked');
  assert(created.is_active === true, 'created model config should be active');

  const listRes = await listModelConfigsRoute(new Request('http://localhost/api/model-configs', { method: 'GET' }));
  assert(listRes.status === 200, 'model config list should return 200');
  const listBody = (await listRes.json()) as { items: Array<{ id: string }> };
  assert(listBody.items.some((item) => item.id === created.id), 'created model config should appear in list');

  const activateMissingRes = await activateModelConfigRoute(new Request('http://localhost/api/model-configs/missing/activate', { method: 'PATCH' }), {
    params: Promise.resolve({ id: 'missing' }),
  });
  assert(activateMissingRes.status === 404, 'activate unknown model config should return 404');
}

async function testScanJobContracts(): Promise<void> {
  const traceId = 'trc_batch9_scan';

  const invalidJsonRes = await createScanJobRoute(
    new Request('http://localhost/api/scan-jobs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-trace-id': traceId,
      },
      body: '{bad}',
    }),
  );
  assert(invalidJsonRes.status === 400, 'scan job invalid json should return 400');
  const invalidJsonBody = (await invalidJsonRes.json()) as { error: { code: string } };
  assert(invalidJsonBody.error.code === 'INVALID_ARGUMENT', 'scan job invalid json code should be INVALID_ARGUMENT');

  const invalidFieldRes = await createScanJobRoute(
    new Request('http://localhost/api/scan-jobs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-trace-id': traceId,
      },
      body: JSON.stringify({
        target: '',
        scan_mode: 'quick',
      }),
    }),
  );
  assert(invalidFieldRes.status === 400, 'scan job missing target should return 400');
  const invalidFieldBody = (await invalidFieldRes.json()) as { error: { details?: { field?: string } } };
  assert(invalidFieldBody.error.details?.field === 'target', 'scan job missing target field should be target');

  const createRes = await createScanJobRoute(
    new Request('http://localhost/api/scan-jobs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-trace-id': traceId,
      },
      body: JSON.stringify({
        target: 'https://example.com',
        scan_mode: 'quick',
        instruction: 'focus auth endpoints',
      }),
    }),
  );
  assert(createRes.status === 202, 'scan job create should return 202');
  assert(createRes.headers.get('x-trace-id') === traceId, 'scan job create should preserve x-trace-id');
  const createBody = (await createRes.json()) as { job_id: string; status: string };
  assert(Boolean(createBody.job_id), 'scan job id should exist');
  assert(createBody.status === 'queued', 'scan job should be queued initially');

  const listRes = await listScanJobsRoute(new Request('http://localhost/api/scan-jobs?page=1&page_size=20', { method: 'GET' }));
  assert(listRes.status === 200, 'scan job list should return 200');
  const listBody = (await listRes.json()) as { items: Array<{ job_id: string }>; pagination: { page: number; page_size: number } };
  assert(listBody.items.some((x) => x.job_id === createBody.job_id), 'created scan job should appear in list');
  assert(listBody.pagination.page === 1, 'scan job list page should be 1');

  const detailRes = await getScanJobRoute(new Request(`http://localhost/api/scan-jobs/${createBody.job_id}`, { method: 'GET' }), {
    params: Promise.resolve({ id: createBody.job_id }),
  });
  assert(detailRes.status === 200, 'scan job detail should return 200');
  const detailBody = (await detailRes.json()) as {
    job_id: string;
    timing: { created_at: string };
    severity_summary: { critical: number; high: number; medium: number; low: number };
  };
  assert(detailBody.job_id === createBody.job_id, 'scan job detail should match requested id');
  assert(Boolean(detailBody.timing.created_at), 'scan job detail should include created_at');
  assert(typeof detailBody.severity_summary.critical === 'number', 'scan job detail should include severity summary');

  const reportRes = await getScanReportRoute(new Request(`http://localhost/api/scan-jobs/${createBody.job_id}/report`, { method: 'GET' }), {
    params: Promise.resolve({ id: createBody.job_id }),
  });
  assert(reportRes.status === 200, 'scan report route should return 200 for existing job');
  const reportBody = (await reportRes.json()) as {
    job_id: string;
    download_tokens: { report: string | null; log: string | null };
  };
  assert(reportBody.job_id === createBody.job_id, 'scan report route should return the same job id');
  assert('report' in reportBody.download_tokens, 'scan report route should include report token field');
  assert('log' in reportBody.download_tokens, 'scan report route should include log token field');

  const missingDetailRes = await getScanJobRoute(new Request('http://localhost/api/scan-jobs/job_missing', { method: 'GET' }), {
    params: Promise.resolve({ id: 'job_missing' }),
  });
  assert(missingDetailRes.status === 404, 'scan job detail should return 404 for unknown id');

  const missingReportRes = await getScanReportRoute(new Request('http://localhost/api/scan-jobs/job_missing/report', { method: 'GET' }), {
    params: Promise.resolve({ id: 'job_missing' }),
  });
  assert(missingReportRes.status === 404, 'scan report route should return 404 for unknown id');
}

async function main(): Promise<void> {
  ensureMigrationsApplied();
  ensureModelConfigTable();
  resetTables();

  await testModelConfigContracts();
  await testScanJobContracts();

  console.log('Batch 9 API contract checks passed');
}

void main();
