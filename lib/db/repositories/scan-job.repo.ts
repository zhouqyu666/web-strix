import { randomUUID } from 'node:crypto';
import { getDb } from '../client.ts';

export type ScanJobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export type SeveritySummary = {
  critical: number;
  high: number;
  medium: number;
  low: number;
};

export type ScanJobRecord = {
  id: string;
  target: string;
  scan_mode: string;
  instruction: string | null;
  status: ScanJobStatus;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  exit_code: number | null;
};

export type ScanReportRecord = {
  id: string;
  job_id: string;
  severity_summary: SeveritySummary;
  findings_count: number;
  report_path: string;
  log_path: string;
  created_at: string;
};

type ScanJobRow = {
  id: string;
  target: string;
  scan_mode: string;
  instruction: string | null;
  status: ScanJobStatus;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  exit_code: number | null;
};

type ScanReportRow = {
  id: string;
  job_id: string;
  severity_summary: string;
  findings_count: number;
  report_path: string;
  log_path: string;
  created_at: string;
};

function parseSeveritySummary(raw: string): SeveritySummary {
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    return {
      critical: Number(value.critical ?? 0),
      high: Number(value.high ?? 0),
      medium: Number(value.medium ?? 0),
      low: Number(value.low ?? 0),
    };
  } catch {
    return { critical: 0, high: 0, medium: 0, low: 0 };
  }
}

export function createScanJob(input: {
  target: string;
  scan_mode: string;
  instruction?: string;
}): ScanJobRecord {
  const db = getDb();
  const id = `job_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO scan_jobs (id, target, scan_mode, instruction, status, created_at, started_at, ended_at, exit_code)
     VALUES (?, ?, ?, ?, 'queued', ?, NULL, NULL, NULL)`,
  ).run(id, input.target, input.scan_mode, input.instruction ?? null, createdAt);

  return {
    id,
    target: input.target,
    scan_mode: input.scan_mode,
    instruction: input.instruction ?? null,
    status: 'queued',
    created_at: createdAt,
    started_at: null,
    ended_at: null,
    exit_code: null,
  };
}

export function markScanJobRunning(jobId: string): void {
  const db = getDb();
  db.prepare(`UPDATE scan_jobs SET status = 'running', started_at = COALESCE(started_at, ?) WHERE id = ?`).run(
    new Date().toISOString(),
    jobId,
  );
}

export function finishScanJob(jobId: string, input: { status: ScanJobStatus; exit_code: number | null }): void {
  const db = getDb();
  db.prepare(`UPDATE scan_jobs SET status = ?, ended_at = ?, exit_code = ? WHERE id = ?`).run(
    input.status,
    new Date().toISOString(),
    input.exit_code,
    jobId,
  );
}

export function upsertScanReport(jobId: string, input: {
  severity_summary: SeveritySummary;
  findings_count: number;
  report_path: string;
  log_path: string;
}): ScanReportRecord {
  const db = getDb();

  const existing = db.prepare('SELECT id FROM scan_reports WHERE job_id = ? LIMIT 1').get(jobId) as { id: string } | undefined;

  const createdAt = new Date().toISOString();
  const severityJson = JSON.stringify(input.severity_summary);

  if (existing) {
    db.prepare(
      `UPDATE scan_reports
       SET severity_summary = ?, findings_count = ?, report_path = ?, log_path = ?, created_at = ?
       WHERE id = ?`,
    ).run(severityJson, input.findings_count, input.report_path, input.log_path, createdAt, existing.id);

    return {
      id: existing.id,
      job_id: jobId,
      severity_summary: input.severity_summary,
      findings_count: input.findings_count,
      report_path: input.report_path,
      log_path: input.log_path,
      created_at: createdAt,
    };
  }

  const id = `rpt_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  db.prepare(
    `INSERT INTO scan_reports (id, job_id, severity_summary, findings_count, report_path, log_path, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, jobId, severityJson, input.findings_count, input.report_path, input.log_path, createdAt);

  return {
    id,
    job_id: jobId,
    severity_summary: input.severity_summary,
    findings_count: input.findings_count,
    report_path: input.report_path,
    log_path: input.log_path,
    created_at: createdAt,
  };
}

export function getScanJobById(jobId: string): (ScanJobRecord & { report?: ScanReportRecord }) | null {
  const db = getDb();
  const job = db
    .prepare(
      'SELECT id, target, scan_mode, instruction, status, created_at, started_at, ended_at, exit_code FROM scan_jobs WHERE id = ? LIMIT 1',
    )
    .get(jobId) as ScanJobRow | undefined;

  if (!job) return null;

  const report = db
    .prepare(
      'SELECT id, job_id, severity_summary, findings_count, report_path, log_path, created_at FROM scan_reports WHERE job_id = ? LIMIT 1',
    )
    .get(jobId) as ScanReportRow | undefined;

  return {
    ...job,
    report: report
      ? {
          ...report,
          severity_summary: parseSeveritySummary(report.severity_summary),
        }
      : undefined,
  };
}

export function listScanJobs(input: {
  status?: string;
  target?: string;
  from?: string;
  to?: string;
  page: number;
  page_size: number;
}): {
  items: Array<ScanJobRecord & { findings_count: number; severity_summary: SeveritySummary }>;
  pagination: { page: number; page_size: number; total: number };
} {
  const db = getDb();
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (input.status) {
    where.push('j.status = ?');
    params.push(input.status);
  }

  if (input.target) {
    where.push('j.target LIKE ?');
    params.push(`%${input.target}%`);
  }

  if (input.from) {
    where.push('j.created_at >= ?');
    params.push(input.from);
  }

  if (input.to) {
    where.push('j.created_at <= ?');
    params.push(input.to);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const offset = (input.page - 1) * input.page_size;

  const countRow = db
    .prepare(`SELECT COUNT(*) as total FROM scan_jobs j ${whereClause}`)
    .get(...params) as { total: number };

  const rows = db
    .prepare(
      `SELECT
         j.id, j.target, j.scan_mode, j.instruction, j.status, j.created_at, j.started_at, j.ended_at, j.exit_code,
         COALESCE(r.findings_count, 0) as findings_count,
         COALESCE(r.severity_summary, '{"critical":0,"high":0,"medium":0,"low":0}') as severity_summary
       FROM scan_jobs j
       LEFT JOIN scan_reports r ON r.job_id = j.id
       ${whereClause}
       ORDER BY j.created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, input.page_size, offset) as Array<ScanJobRow & { findings_count: number; severity_summary: string }>;

  return {
    items: rows.map((row) => ({
      id: row.id,
      target: row.target,
      scan_mode: row.scan_mode,
      instruction: row.instruction,
      status: row.status,
      created_at: row.created_at,
      started_at: row.started_at,
      ended_at: row.ended_at,
      exit_code: row.exit_code,
      findings_count: Number(row.findings_count ?? 0),
      severity_summary: parseSeveritySummary(row.severity_summary),
    })),
    pagination: {
      page: input.page,
      page_size: input.page_size,
      total: Number(countRow.total ?? 0),
    },
  };
}
