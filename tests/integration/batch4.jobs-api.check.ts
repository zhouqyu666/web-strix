import { getDb } from '../../lib/db/client.ts';
import { ensureMigrationsApplied } from '../../lib/runner/job-service.ts';
import { POST as createJob, GET as listJobsRoute } from '../../app/api/scan-jobs/route.ts';
import { GET as getJobRoute } from '../../app/api/scan-jobs/[id]/route.ts';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function resetTables(): void {
  const db = getDb();
  db.exec('DELETE FROM scan_reports;');
  db.exec('DELETE FROM scan_jobs;');
}

async function testCreateListAndDetail(): Promise<void> {
  ensureMigrationsApplied();
  resetTables();

  const createReq = new Request('http://localhost/api/scan-jobs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      target: 'https://example.com',
      scan_mode: 'quick',
      instruction: 'focus on auth',
    }),
  });

  const createRes = await createJob(createReq);
  assert(createRes.status === 202, 'create scan job should return 202');
  const createJson = await createRes.json() as { job_id: string; status: string };
  assert(Boolean(createJson.job_id), 'job_id should be present');
  assert(createJson.status === 'queued', 'initial status should be queued');

  const listReq = new Request('http://localhost/api/scan-jobs?page=1&page_size=20', {
    method: 'GET',
  });
  const listRes = await listJobsRoute(listReq);
  assert(listRes.status === 200, 'list scan jobs should return 200');
  const listJson = await listRes.json() as { items: Array<{ job_id: string }> };
  assert(listJson.items.length >= 1, 'list should include at least one job');
  assert(listJson.items.some((x) => x.job_id === createJson.job_id), 'created job should be listed');

  const detailRes = await getJobRoute(new Request(`http://localhost/api/scan-jobs/${createJson.job_id}`), {
    params: Promise.resolve({ id: createJson.job_id }),
  });
  assert(detailRes.status === 200, 'job detail should return 200');
  const detailJson = await detailRes.json() as { job_id: string; status: string; timing: { created_at: string } };
  assert(detailJson.job_id === createJson.job_id, 'detail job_id should match');
  assert(Boolean(detailJson.timing.created_at), 'detail should include timing.created_at');
}

async function main(): Promise<void> {
  await testCreateListAndDetail();
  console.log('Batch 4 jobs API checks passed');
}

void main();
