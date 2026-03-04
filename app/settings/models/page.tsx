'use client';

import { useEffect, useMemo, useState } from 'react';
import { ModelConfigForm } from '../../../components/forms/model-config-form';

type ModelConfig = {
  id: string;
  provider: string;
  model_name: string;
  auth_type: 'api_key' | 'router_key';
  secret_masked: string;
  is_active: boolean;
  created_at: string;
};

type ListResponse = { items: ModelConfig[] };

type ApiError = {
  error?: {
    message?: string;
  };
};

async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ApiError;
    return body.error?.message ?? `Request failed with ${response.status}`;
  } catch {
    return `Request failed with ${response.status}`;
  }
}

export default function ModelConfigPage() {
  const [items, setItems] = useState<ModelConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  async function loadItems() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/model-configs', { method: 'GET' });
      if (!res.ok) {
        throw new Error(await parseError(res));
      }
      const json = (await res.json()) as ListResponse;
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load model configs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadItems();
  }, []);

  async function handleCreate(payload: {
    provider: string;
    model_name: string;
    auth_type: 'api_key' | 'router_key';
    secret_value: string;
    is_active: boolean;
  }) {
    setSubmitting(true);
    setActionMessage(null);

    const res = await fetch('/api/model-configs', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      setSubmitting(false);
      throw new Error(await parseError(res));
    }

    setSubmitting(false);
    setActionMessage('Model config created successfully.');
    await loadItems();
  }

  async function handleActivate(id: string) {
    setActivatingId(id);
    setActionMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/model-configs/${id}/activate`, { method: 'PATCH' });
      if (!res.ok) {
        throw new Error(await parseError(res));
      }
      setActionMessage(`Activated config: ${id}`);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate model config');
    } finally {
      setActivatingId(null);
    }
  }

  const hasItems = useMemo(() => items.length > 0, [items.length]);

  return (
    <main style={{ maxWidth: 960, margin: '24px auto', padding: '0 16px 40px' }}>
      <h1 style={{ marginBottom: 4 }}>Model Configuration</h1>
      <p style={{ marginTop: 0, opacity: 0.85 }}>Create and activate model configs for Strix runs.</p>

      <ModelConfigForm submitting={submitting} onSubmit={handleCreate} />

      {actionMessage ? <p style={{ color: '#99f0a8' }}>{actionMessage}</p> : null}
      {error ? <p style={{ color: '#ff9b9b' }}>{error}</p> : null}

      <section style={{ marginTop: 12 }}>
        <h3>Configured Models</h3>

        {loading ? <p>Loading model configs...</p> : null}

        {!loading && !hasItems ? <p>No model configs yet.</p> : null}

        {!loading && hasItems ? (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th align="left">Provider</th>
                <th align="left">Model</th>
                <th align="left">Auth</th>
                <th align="left">Secret</th>
                <th align="left">Active</th>
                <th align="left">Created</th>
                <th align="left">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.provider}</td>
                  <td>{item.model_name}</td>
                  <td>{item.auth_type}</td>
                  <td>{item.secret_masked}</td>
                  <td>{item.is_active ? 'Yes' : 'No'}</td>
                  <td>{new Date(item.created_at).toLocaleString()}</td>
                  <td>
                    <button
                      onClick={() => void handleActivate(item.id)}
                      disabled={item.is_active || activatingId === item.id}
                    >
                      {item.is_active ? 'Active' : activatingId === item.id ? 'Activating...' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </main>
  );
}
