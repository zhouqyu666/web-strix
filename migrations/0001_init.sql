-- Batch 1 initial schema

CREATE TABLE IF NOT EXISTS model_configs (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  model_name TEXT NOT NULL,
  auth_type TEXT NOT NULL,
  secret_ref TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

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

CREATE INDEX IF NOT EXISTS idx_scan_jobs_status ON scan_jobs(status);
CREATE INDEX IF NOT EXISTS idx_scan_jobs_created_at ON scan_jobs(created_at);
CREATE INDEX IF NOT EXISTS idx_scan_reports_job_id ON scan_reports(job_id);
