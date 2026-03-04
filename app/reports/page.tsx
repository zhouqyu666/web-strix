import { ReportFilters } from '../../components/reports/report-filters';
import { ReportTable } from '../../components/reports/report-table';

type SeveritySummary = {
  critical: number;
  high: number;
  medium: number;
  low: number;
};

type ReportRow = {
  job_id: string;
  target: string;
  scan_mode: string;
  status: string;
  findings_count: number;
  severity_summary: SeveritySummary;
  created_at: string;
};

type ReportsResponse = {
  items: ReportRow[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
  };
};

async function fetchReports(searchParams: Record<string, string | string[] | undefined>): Promise<ReportsResponse> {
  const params = new URLSearchParams();

  const status = typeof searchParams.status === 'string' ? searchParams.status : '';
  const target = typeof searchParams.target === 'string' ? searchParams.target : '';
  const from = typeof searchParams.from === 'string' ? searchParams.from : '';
  const to = typeof searchParams.to === 'string' ? searchParams.to : '';
  const page = typeof searchParams.page === 'string' ? searchParams.page : '1';
  const pageSize = typeof searchParams.page_size === 'string' ? searchParams.page_size : '20';

  if (status) params.set('status', status);
  if (target) params.set('target', target);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  params.set('page', page);
  params.set('page_size', pageSize);

  const base = process.env.NEXT_PUBLIC_APP_BASE_URL ?? 'http://localhost';
  const res = await fetch(`${base}/api/scan-jobs?${params.toString()}`, { cache: 'no-store' });

  if (!res.ok) {
    return {
      items: [],
      pagination: { page: 1, page_size: 20, total: 0 },
    };
  }

  return (await res.json()) as ReportsResponse;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const data = await fetchReports(resolved);

  const initialFilters = {
    status: typeof resolved.status === 'string' ? resolved.status : '',
    target: typeof resolved.target === 'string' ? resolved.target : '',
    from: typeof resolved.from === 'string' ? resolved.from : '',
    to: typeof resolved.to === 'string' ? resolved.to : '',
  };

  return (
    <main style={{ maxWidth: 1100, margin: '24px auto', padding: '0 16px 40px' }}>
      <h1 style={{ marginBottom: 4 }}>Reports</h1>
      <p style={{ marginTop: 0, opacity: 0.85 }}>Query scan jobs and view risk summaries.</p>

      <ReportFilters initial={initialFilters} />

      <div style={{ marginBottom: 10, opacity: 0.9 }}>
        Total: {data.pagination.total} | Page: {data.pagination.page} /{' '}
        {Math.max(1, Math.ceil(data.pagination.total / Math.max(1, data.pagination.page_size)))}
      </div>

      <ReportTable rows={data.items} />

      <div style={{ marginTop: 14, display: 'flex', gap: 12 }}>
        <a href="/scans/new" style={{ color: '#7cc4ff' }}>
          New Scan
        </a>
        <a href="/settings/models" style={{ color: '#7cc4ff' }}>
          Model Configs
        </a>
      </div>
    </main>
  );
}
