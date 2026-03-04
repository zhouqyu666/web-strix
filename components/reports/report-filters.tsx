'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

type Filters = {
  status: string;
  target: string;
  from: string;
  to: string;
};

type Props = {
  initial: Filters;
};

export function ReportFilters({ initial }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  const [status, setStatus] = useState(initial.status);
  const [target, setTarget] = useState(initial.target);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const params = new URLSearchParams(search.toString());
    if (status) params.set('status', status); else params.delete('status');
    if (target) params.set('target', target); else params.delete('target');
    if (from) params.set('from', from); else params.delete('from');
    if (to) params.set('to', to); else params.delete('to');
    params.set('page', '1');

    router.push(`${pathname}?${params.toString()}`);
  }

  function clearFilters() {
    const params = new URLSearchParams(search.toString());
    ['status', 'target', 'from', 'to'].forEach((k) => params.delete(k));
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <form onSubmit={applyFilters} style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
      <h3 style={{ marginBottom: 0 }}>Filters</h3>

      <label>
        Status
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ marginLeft: 8 }}>
          <option value="">All</option>
          <option value="queued">queued</option>
          <option value="running">running</option>
          <option value="succeeded">succeeded</option>
          <option value="failed">failed</option>
          <option value="cancelled">cancelled</option>
        </select>
      </label>

      <label>
        Target contains
        <input value={target} onChange={(e) => setTarget(e.target.value)} style={{ marginLeft: 8 }} />
      </label>

      <label>
        From
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ marginLeft: 8 }} />
      </label>

      <label>
        To
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ marginLeft: 8 }} />
      </label>

      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit">Apply</button>
        <button type="button" onClick={clearFilters}>Clear</button>
      </div>
    </form>
  );
}
