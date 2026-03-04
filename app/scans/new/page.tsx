'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ScanJobForm } from '../../../components/forms/scan-job-form';

type ModelConfig = {
  id: string;
  provider: string;
  model_name: string;
  is_active: boolean;
};

type ModelConfigListResponse = {
  items: ModelConfig[];
};

type CreateScanJobResponse = {
  job_id: string;
  status: string;
  created_at: string;
};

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

export default function NewScanPage() {
  const router = useRouter();

  const [modelConfigs, setModelConfigs] = useState<ModelConfig[]>([]);
  const [loadingModels, setLoadingModels] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function loadModelConfigs() {
    setLoadingModels(true);
    setError(null);

    try {
      const res = await fetch('/api/model-configs', { method: 'GET' });
      if (!res.ok) {
        throw new Error(await parseError(res));
      }
      const data = (await res.json()) as ModelConfigListResponse;
      setModelConfigs(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load model configs');
    } finally {
      setLoadingModels(false);
    }
  }

  useEffect(() => {
    void loadModelConfigs();
  }, []);

  const modelOptions = useMemo(
    () =>
      modelConfigs.map((config) => ({
        id: config.id,
        label: `${config.provider} / ${config.model_name}${config.is_active ? ' (active)' : ''}`,
      })),
    [modelConfigs],
  );

  const activeModelConfigId = useMemo(() => {
    return modelConfigs.find((x) => x.is_active)?.id;
  }, [modelConfigs]);

  async function handleSubmit(payload: {
    target: string;
    scan_mode: 'quick' | 'full';
    instruction?: string;
    model_config_id?: string;
  }) {
    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await fetch('/api/scan-jobs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(await parseError(res));
      }

      const json = (await res.json()) as CreateScanJobResponse;
      setSuccessMessage(`Scan job created: ${json.job_id}`);

      router.push(`/reports/${json.job_id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit scan job');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: 960, margin: '24px auto', padding: '0 16px 40px' }}>
      <h1 style={{ marginBottom: 4 }}>New Scan</h1>
      <p style={{ marginTop: 0, opacity: 0.85 }}>Submit a Strix scan job and track results in reports.</p>

      {loadingModels ? <p>Loading model configs...</p> : null}
      {error ? <p style={{ color: '#ff9b9b' }}>{error}</p> : null}
      {successMessage ? <p style={{ color: '#99f0a8' }}>{successMessage}</p> : null}

      {!loadingModels ? (
        <ScanJobForm
          submitting={submitting}
          modelOptions={modelOptions}
          defaultModelConfigId={activeModelConfigId}
          onSubmit={handleSubmit}
        />
      ) : null}

      <div style={{ marginTop: 12, display: 'flex', gap: 12 }}>
        <a href="/reports" style={{ color: '#7cc4ff' }}>
          Go to Reports
        </a>
        <a href="/settings/models" style={{ color: '#7cc4ff' }}>
          Manage Model Configs
        </a>
      </div>
    </main>
  );
}
