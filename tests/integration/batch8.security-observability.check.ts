import { issueDownloadToken, verifyDownloadToken } from '../../lib/security/token-signer.ts';
import { createTraceId } from '../../lib/observability/logger.ts';
import { inc, observeMs, getMetricsSnapshot } from '../../lib/observability/metrics.ts';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function testTokenSigner(): Promise<void> {
  const token = issueDownloadToken({
    kind: 'report',
    job_id: 'job_test_1',
    path: '/tmp/report.json',
    ttl_seconds: 2,
  });

  const verified = verifyDownloadToken(token);
  assert(verified.ok, 'issued token should verify');
  if (verified.ok) {
    assert(verified.payload.job_id === 'job_test_1', 'token payload job_id mismatch');
    assert(verified.payload.kind === 'report', 'token payload kind mismatch');
  }

  await sleep(2200);
  const expired = verifyDownloadToken(token);
  assert(!expired.ok, 'token should expire');
}

function testMetricsAndTrace(): void {
  const traceId = createTraceId();
  assert(traceId.startsWith('trc_'), 'trace id prefix mismatch');

  inc('test_counter_total');
  observeMs('test_duration_ms', 10);
  observeMs('test_duration_ms', 30);
  const snapshot = getMetricsSnapshot();

  assert(snapshot.counters['test_counter_total'] === 1, 'counter metric mismatch');
  assert(snapshot.histograms['test_duration_ms'].count === 2, 'histogram count mismatch');
}

async function main(): Promise<void> {
  await testTokenSigner();
  testMetricsAndTrace();
  console.log('Batch 8 security and observability checks passed');
}

void main();
