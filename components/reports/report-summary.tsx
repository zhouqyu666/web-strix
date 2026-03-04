type SeveritySummary = {
  critical: number;
  high: number;
  medium: number;
  low: number;
};

type Props = {
  summary: SeveritySummary;
  findingsCount: number;
};

export function ReportSummary({ summary, findingsCount }: Props) {
  return (
    <section style={{ border: '1px solid #2f3650', borderRadius: 8, padding: 12, marginBottom: 12 }}>
      <h3 style={{ marginTop: 0 }}>Risk Summary</h3>
      <p style={{ margin: '0 0 6px 0' }}>Findings: {findingsCount}</p>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        <li>Critical: {summary.critical}</li>
        <li>High: {summary.high}</li>
        <li>Medium: {summary.medium}</li>
        <li>Low: {summary.low}</li>
      </ul>
    </section>
  );
}
