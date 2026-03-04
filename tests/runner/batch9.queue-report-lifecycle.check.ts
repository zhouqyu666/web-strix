import { getDb } from '../../lib/db/client.ts';
import { ensureMigrationsApplied, createAndQueueScanJob, getJob } from '../../lib/runner/job-service.ts';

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

  throw new Error(`job ${jobId} did not reach terminal state before timeout`);
}

async function testQueueToReportLifecycle(): Promise<void> {
  ensureMigrationsApplied();
  resetTables();

  process.env.STRIX_BIN = '/bin/true';

  const created = createAndQueueScanJob({
    target: 'https://example.com',
    scan_mode: 'quick',
    instruction: 'focus auth and session handling',
    trace_id: 'trc_batch9_runner',
  });

  assert(created.status === 'queued', 'newly created job should start as queued');

  const terminal = await waitForTerminalJob(created.id);
  assert(['succeeded', 'failed', 'cancelled'].includes(terminal.status), 'job should eventually become terminal');
  assert(Boolean(terminal.started_at), 'job should have started_at set');
  assert(Boolean(terminal.ended_at), 'job should have ended_at set');
  assert(terminal.report, 'terminal job should have persisted report row');

  if (terminal.report) {
    assert(typeof terminal.report.findings_count === 'number', 'report should include findings_count');
    assert(typeof terminal.report.severity_summary.high === 'number', 'report should include severity summary numbers');
    assert(typeof terminal.report.log_path === 'string', 'report should include log_path string');
  }
}

async function main(): Promise<void> {
  await testQueueToReportLifecycle();
  console.log('Batch 9 queue-to-report lifecycle checks passed');
}

void main();
