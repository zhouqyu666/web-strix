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

type Props = {
  rows: ReportRow[];
};

function summaryText(summary: SeveritySummary): string {
  return `C:${summary.critical} H:${summary.high} M:${summary.medium} L:${summary.low}`;
}

export function ReportTable({ rows }: Props) {
  if (!rows.length) {
    return <p>No reports found for current filters.</p>;
  }

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          <th align="left">Job ID</th>
          <th align="left">Target</th>
          <th align="left">Mode</th>
          <th align="left">Status</th>
          <th align="left">Findings</th>
          <th align="left">Severity</th>
          <th align="left">Created</th>
          <th align="left">Action</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.job_id}>
            <td>{row.job_id}</td>
            <td>{row.target}</td>
            <td>{row.scan_mode}</td>
            <td>{row.status}</td>
            <td>{row.findings_count}</td>
            <td>{summaryText(row.severity_summary)}</td>
            <td>{new Date(row.created_at).toLocaleString()}</td>
            <td>
              <a href={`/reports/${row.job_id}`} style={{ color: '#7cc4ff' }}>
                View
              </a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
