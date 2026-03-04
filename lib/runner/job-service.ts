import { enqueueRun } from './queue.ts';
import { parseStrixReport } from './strix-parser.ts';
import {
  createScanJob,
  finishScanJob,
  getScanJobById,
  listScanJobs,
  markScanJobRunning,
  upsertScanReport,
  type ScanJobRecord,
} from '../db/repositories/scan-job.repo.ts';
import { getDb } from '../db/client.ts';
import { createTraceId, info, warn, hashForAudit } from '../observability/logger.ts';
import { inc } from '../observability/metrics.ts';

export type CreateScanAndQueueInput = {
  target: string;
  scan_mode: 'quick' | 'full';
  instruction?: string;
  trace_id?: string;
};

function mapRunnerStatusToJobStatus(status: string): 'succeeded' | 'failed' | 'cancelled' {
  if (status === 'succeeded') return 'succeeded';
  if (status === 'cancelled') return 'cancelled';
  return 'failed';
}

function getLogPath(stdoutPath: string, stderrPath: string): string {
  return `${stdoutPath};${stderrPath}`;
}

export function createAndQueueScanJob(input: CreateScanAndQueueInput): ScanJobRecord {
  const traceId = input.trace_id ?? createTraceId();

  const job = createScanJob({
    target: input.target,
    scan_mode: input.scan_mode,
    instruction: input.instruction,
  });

  info('scan job created', {
    trace_id: traceId,
    component: 'runner.job-service',
    job_id: job.id,
    target_hash: hashForAudit(input.target),
    scan_mode: input.scan_mode,
  });
  inc('scan_jobs_created_total');

  enqueueRun(
    {
      target: input.target,
      scan_mode: input.scan_mode,
      instruction: input.instruction,
      non_interactive: true,
    },
    {
      run_id: job.id,
      trace_id: traceId,
    },
    {
      onStarted: () => {
        markScanJobRunning(job.id);
        info('scan job running', {
          trace_id: traceId,
          component: 'runner.job-service',
          job_id: job.id,
        });
      },
      onFinished: (_qj, result) => {
        const parsed = parseStrixReport(result.artifact_dir);
        const terminalStatus = mapRunnerStatusToJobStatus(result.status);

        finishScanJob(job.id, {
          status: terminalStatus,
          exit_code: result.exit_code,
        });

        upsertScanReport(job.id, {
          severity_summary: parsed.severity_summary,
          findings_count: parsed.findings_count,
          report_path: parsed.report_path ?? '',
          log_path: getLogPath(result.stdout_path, result.stderr_path),
        });

        inc('scan_jobs_finished_total', { status: terminalStatus });
        info('scan job finished', {
          trace_id: traceId,
          component: 'runner.job-service',
          job_id: job.id,
          status: terminalStatus,
          findings_count: parsed.findings_count,
        });

        if (parsed.warnings.length) {
          warn('scan report parser warnings', {
            trace_id: traceId,
            component: 'runner.job-service',
            job_id: job.id,
            warnings: parsed.warnings,
          });
        }
      },
    },
  );

  return job;
}

export function listJobs(params: {
  status?: string;
  target?: string;
  from?: string;
  to?: string;
  page: number;
  page_size: number;
}) {
  return listScanJobs(params);
}

export function getJob(jobId: string) {
  return getScanJobById(jobId);
}

export function ensureMigrationsApplied(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS scan_jobs (
      id TEXT PRIMARY KEY,
      target TEXT NOT NULL,
      scan_mode TEXT NOT NULL,
      instruction TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      started_at TEXT,
      ended_at TEXT,
      exit_code INTEGER
    );
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS scan_reports (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      severity_summary TEXT NOT NULL,
      findings_count INTEGER NOT NULL DEFAULT 0,
      report_path TEXT NOT NULL,
      log_path TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(job_id) REFERENCES scan_jobs(id)
    );
  `);
}
