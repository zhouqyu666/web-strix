import { getDb } from '../../lib/db/client.ts';
import { ensureMigrationsApplied, createAndQueueScanJob, getJob } from '../../lib/runner/job-service.ts';
import { GET as healthRoute } from '../../app/api/health/route.ts';
import { GET as reportRoute } from '../../app/api/scan-jobs/[id]/report/route.ts';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resetTables(): void {
  const db = getDb();
  db.exec('DELETE FROM scan_reports;');
  db.exec('DELETE FROM scan_jobs;');
}

async function waitForTerminalJob(jobId: string, timeoutMs = 15000): Promise<NonNullable<ReturnType<typeof getJob>>> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const job = getJob(jobId);
    if (job && ['succeeded', 'failed', 'cancelled'].includes(job.status)) {
      return job;
    }
    await sleep(200);
  }
  throw new Error(`job ${jobId} did not reach terminal state`);
}

async function testHealthDockerOptional(): Promise<void> {
  process.env.HEALTH_REQUIRE_DOCKER = 'false';
  const res = await healthRoute(new Request('http://localhost/api/health', { method: 'GET' }));
  const body = (await res.json()) as {
    checks: { database: { ok: boolean }; docker: { ok: boolean; required: boolean } };
  };

  assert(res.status === 200 || res.status === 503, 'health route should return valid status');
  assert(body.checks.docker.required === false, 'health docker.required should reflect env flag');

  if (body.checks.database.ok) {
    assert(res.status === 200, 'health should be 200 when database is healthy and docker is optional');
  }
}

async function testReportTokensSuppressedWhenPathsMissing(): Promise<void> {
  ensureMigrationsApplied();
  resetTables();

  process.env.STRIX_BIN = '/bin/true';
  const created = createAndQueueScanJob({
    target: 'https://example.com',
    scan_mode: 'quick',
    instruction: 'batch10 artifact path behavior',
    trace_id: 'trc_batch10',
  });

  const terminal = await waitForTerminalJob(created.id);
  assert(Boolean(terminal.report), 'job should have report row');

  const db = getDb();
  db.prepare('UPDATE scan_reports SET report_path = ?, log_path = ? WHERE job_id = ?').run('', '', created.id);

  const res = await reportRoute(new Request(`http://localhost/api/scan-jobs/${created.id}/report`, { method: 'GET' }), {
    params: Promise.resolve({ id: created.id }),
  });
  assert(res.status === 200, 'report route should return 200');

  const body = (await res.json()) as {
    report_path: string | null;
    log_path: string | null;
    download_tokens: { report: string | null; log: string | null };
  };

  assert(body.report_path === null, 'report_path should be null when report artifact path is missing');
  assert(body.log_path === null, 'log_path should be null when artifact paths are invalid');
  assert(body.download_tokens.report === null, 'report token should be null when report path missing');
  assert(body.download_tokens.log === null, 'log token should be null when log path missing');
}

async function main(): Promise<void> {
  await testHealthDockerOptional();
  await testReportTokensSuppressedWhenPathsMissing();
  console.log('Batch 10 stabilization checks passed');
}

void main();
