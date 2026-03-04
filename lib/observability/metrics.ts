type CounterMap = Map<string, number>;
type HistogramMap = Map<string, number[]>;

const counters: CounterMap = new Map();
const histograms: HistogramMap = new Map();

function key(name: string, labels?: Record<string, string | number | boolean>): string {
  if (!labels) return name;
  const encoded = Object.entries(labels)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(',');
  return `${name}{${encoded}}`;
}

export function inc(name: string, labels?: Record<string, string | number | boolean>, value = 1): void {
  const k = key(name, labels);
  counters.set(k, (counters.get(k) ?? 0) + value);
}

export function observeMs(name: string, valueMs: number, labels?: Record<string, string | number | boolean>): void {
  const k = key(name, labels);
  const arr = histograms.get(k) ?? [];
  arr.push(valueMs);
  histograms.set(k, arr);
}

export function getMetricsSnapshot(): {
  counters: Record<string, number>;
  histograms: Record<string, { count: number; p50: number; p95: number; max: number }>;
} {
  const counterObj = Object.fromEntries(counters.entries());

  const histogramObj: Record<string, { count: number; p50: number; p95: number; max: number }> = {};
  for (const [k, values] of histograms.entries()) {
    const sorted = [...values].sort((a, b) => a - b);
    const count = sorted.length;
    const p50 = count ? sorted[Math.floor(count * 0.5)] : 0;
    const p95 = count ? sorted[Math.floor(count * 0.95)] : 0;
    const max = count ? sorted[count - 1] : 0;
    histogramObj[k] = { count, p50, p95, max };
  }

  return {
    counters: counterObj,
    histograms: histogramObj,
  };
}
