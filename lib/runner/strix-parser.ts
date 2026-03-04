import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type SeveritySummary = {
  critical: number;
  high: number;
  medium: number;
  low: number;
};

export type ParsedReport = {
  findings_count: number;
  severity_summary: SeveritySummary;
  report_path: string | null;
  warnings: string[];
};

function zeroSummary(): SeveritySummary {
  return { critical: 0, high: 0, medium: 0, low: 0 };
}

function normalizeSeverity(input: string): keyof SeveritySummary | null {
  const s = input.toLowerCase();
  if (s.includes('critical')) return 'critical';
  if (s.includes('high')) return 'high';
  if (s.includes('medium')) return 'medium';
  if (s.includes('low')) return 'low';
  return null;
}

function summaryFromFindings(findings: unknown[]): SeveritySummary {
  const summary = zeroSummary();
  for (const item of findings) {
    if (!item || typeof item !== 'object') continue;
    const severityRaw = String((item as Record<string, unknown>).severity ?? '');
    const key = normalizeSeverity(severityRaw);
    if (key) summary[key] += 1;
  }
  return summary;
}

function findReportJson(artifactDir: string): string | null {
  const direct = join(artifactDir, 'report.json');
  if (existsSync(direct)) return direct;

  const entries = readdirSync(artifactDir, { withFileTypes: true });
  const jsonFile = entries.find((e) => e.isFile() && e.name.endsWith('.json'));
  return jsonFile ? join(artifactDir, jsonFile.name) : null;
}

export function parseStrixReport(artifactDir: string): ParsedReport {
  const warnings: string[] = [];
  const reportPath = findReportJson(artifactDir);

  if (!reportPath) {
    warnings.push('report json not found in artifact directory');
    return {
      findings_count: 0,
      severity_summary: zeroSummary(),
      report_path: null,
      warnings,
    };
  }

  try {
    const raw = readFileSync(reportPath, 'utf-8');
    const json = JSON.parse(raw) as Record<string, unknown>;

    // Common structure 1: { findings: [...] }
    if (Array.isArray(json.findings)) {
      const summary = summaryFromFindings(json.findings);
      return {
        findings_count: json.findings.length,
        severity_summary: summary,
        report_path: reportPath,
        warnings,
      };
    }

    // Common structure 2: { vulnerabilities: [...] }
    if (Array.isArray(json.vulnerabilities)) {
      const summary = summaryFromFindings(json.vulnerabilities);
      return {
        findings_count: json.vulnerabilities.length,
        severity_summary: summary,
        report_path: reportPath,
        warnings,
      };
    }

    // Common structure 3: { summary: { findings_count, severity_summary } }
    if (json.summary && typeof json.summary === 'object') {
      const summaryObj = json.summary as Record<string, unknown>;
      const findingsCount = Number(summaryObj.findings_count ?? 0);
      const sev = (summaryObj.severity_summary ?? {}) as Record<string, unknown>;
      return {
        findings_count: Number.isFinite(findingsCount) ? findingsCount : 0,
        severity_summary: {
          critical: Number(sev.critical ?? 0),
          high: Number(sev.high ?? 0),
          medium: Number(sev.medium ?? 0),
          low: Number(sev.low ?? 0),
        },
        report_path: reportPath,
        warnings,
      };
    }

    warnings.push('unknown report json structure; returning zero summary');
    return {
      findings_count: 0,
      severity_summary: zeroSummary(),
      report_path: reportPath,
      warnings,
    };
  } catch (error) {
    warnings.push(`failed to parse report json: ${error instanceof Error ? error.message : 'unknown error'}`);
    return {
      findings_count: 0,
      severity_summary: zeroSummary(),
      report_path: reportPath,
      warnings,
    };
  }
}
