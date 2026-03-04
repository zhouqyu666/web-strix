import { ReportSummary } from '../../../components/reports/report-summary';

type SeveritySummary = {
  critical: number;
  high: number;
  medium: number;
  low: number;
};

type DetailResponse = {
  job_id: string;
  target: string;
  scan_mode: string;
  instruction?: string | null;
  status: string;
  timing: {
    created_at: string;
    started_at?: string | null;
    ended_at?: string | null;
  };
  exit_code: number | null;
  findings_count: number;
  severity_summary: SeveritySummary;
  report?: {
    report_path: string;
    log_path: string;
    created_at: string;
  } | null;
};

type ArtifactResponse = {
  job_id: string;
  report_path: string | null;
  log_path: string | null;
  download_tokens: {
    report: string | null;
    log: string | null;
  };
};

async function fetchDetail(jobId: string): Promise<DetailResponse | null> {
  const base = process.env.NEXT_PUBLIC_APP_BASE_URL ?? 'http://localhost';
  const res = await fetch(`${base}/api/scan-jobs/${jobId}`, { cache: 'no-store' });
  if (!res.ok) return null;
  return (await res.json()) as DetailResponse;
}

async function fetchArtifacts(jobId: string): Promise<ArtifactResponse | null> {
  const base = process.env.NEXT_PUBLIC_APP_BASE_URL ?? 'http://localhost';
  const res = await fetch(`${base}/api/scan-jobs/${jobId}/report`, { cache: 'no-store' });
  if (!res.ok) return null;
  return (await res.json()) as ArtifactResponse;
}

function fmt(ts?: string | null): string {
  return ts ? new Date(ts).toLocaleString() : '-';
}

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await fetchDetail(id);

  if (!detail) {
    return (
      <main style={{ maxWidth: 960, margin: '24px auto', padding: '0 16px 40px' }}>
        <h1>Report not found</h1>
        <a href="/reports" style={{ color: '#7cc4ff' }}>
          Back to Reports
        </a>
      </main>
    );
  }

  const artifacts = await fetchArtifacts(id);

  return (
    <main style={{ maxWidth: 960, margin: '24px auto', padding: '0 16px 40px' }}>
      <h1 style={{ marginBottom: 4 }}>Report Detail</h1>
      <p style={{ marginTop: 0, opacity: 0.85 }}>Job ID: {detail.job_id}</p>

      <ReportSummary summary={detail.severity_summary} findingsCount={detail.findings_count} />

      <section style={{ border: '1px solid #2f3650', borderRadius: 8, padding: 12, marginBottom: 12 }}>
        <h3 style={{ marginTop: 0 }}>Execution</h3>
        <p style={{ margin: '4px 0' }}>Target: {detail.target}</p>
        <p style={{ margin: '4px 0' }}>Mode: {detail.scan_mode}</p>
        <p style={{ margin: '4px 0' }}>Status: {detail.status}</p>
        <p style={{ margin: '4px 0' }}>Exit Code: {String(detail.exit_code)}</p>
        <p style={{ margin: '4px 0' }}>Created: {fmt(detail.timing.created_at)}</p>
        <p style={{ margin: '4px 0' }}>Started: {fmt(detail.timing.started_at)}</p>
        <p style={{ margin: '4px 0' }}>Ended: {fmt(detail.timing.ended_at)}</p>
      </section>

      <section style={{ border: '1px solid #2f3650', borderRadius: 8, padding: 12 }}>
        <h3 style={{ marginTop: 0 }}>Artifacts</h3>
        <p style={{ margin: '4px 0' }}>Report Path: {artifacts?.report_path ?? detail.report?.report_path ?? '-'}</p>
        <p style={{ margin: '4px 0' }}>Log Path: {artifacts?.log_path ?? detail.report?.log_path ?? '-'}</p>
        <p style={{ margin: '4px 0' }}>
          Report Token: {artifacts?.download_tokens.report ?? '-'}
        </p>
        <p style={{ margin: '4px 0' }}>
          Log Token: {artifacts?.download_tokens.log ?? '-'}
        </p>
      </section>

      <div style={{ marginTop: 14, display: 'flex', gap: 12 }}>
        <a href="/reports" style={{ color: '#7cc4ff' }}>
          Back to Reports
        </a>
        <a href="/scans/new" style={{ color: '#7cc4ff' }}>
          New Scan
        </a>
      </div>
    </main>
  );
}
