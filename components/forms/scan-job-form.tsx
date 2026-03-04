'use client';

import { useMemo, useState } from 'react';

type ScanMode = 'quick' | 'full';

type CreateScanJobPayload = {
  target: string;
  scan_mode: ScanMode;
  instruction?: string;
  model_config_id?: string;
};

type ModelConfigOption = {
  id: string;
  label: string;
};

type Props = {
  submitting: boolean;
  modelOptions: ModelConfigOption[];
  defaultModelConfigId?: string;
  onSubmit: (payload: CreateScanJobPayload) => Promise<void>;
};

export function ScanJobForm({
  submitting,
  modelOptions,
  defaultModelConfigId,
  onSubmit,
}: Props) {
  const [target, setTarget] = useState('https://example.com');
  const [scanMode, setScanMode] = useState<ScanMode>('quick');
  const [instruction, setInstruction] = useState('focus on auth and broken access control');
  const [modelConfigId, setModelConfigId] = useState(defaultModelConfigId ?? '');
  const [error, setError] = useState<string | null>(null);

  const isValid = useMemo(() => {
    return target.trim().length > 0;
  }, [target]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!isValid) {
      setError('Target is required.');
      return;
    }

    try {
      await onSubmit({
        target: target.trim(),
        scan_mode: scanMode,
        instruction: instruction.trim() || undefined,
        model_config_id: modelConfigId || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit scan job');
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
      <h3 style={{ marginBottom: 0 }}>Create Scan Job</h3>

      <label>
        Target (URL or local path)
        <input
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="https://example.com"
          style={{ width: '100%', marginTop: 4 }}
        />
      </label>

      <label>
        Scan Mode
        <select value={scanMode} onChange={(e) => setScanMode(e.target.value as ScanMode)} style={{ width: '100%', marginTop: 4 }}>
          <option value="quick">quick</option>
          <option value="full">full</option>
        </select>
      </label>

      <label>
        Model Config (optional)
        <select
          value={modelConfigId}
          onChange={(e) => setModelConfigId(e.target.value)}
          style={{ width: '100%', marginTop: 4 }}
        >
          <option value="">Use active model config</option>
          {modelOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label>
        Instruction (optional)
        <textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          rows={4}
          style={{ width: '100%', marginTop: 4 }}
        />
      </label>

      {error ? <p style={{ color: '#ff9b9b', margin: 0 }}>{error}</p> : null}

      <button type="submit" disabled={submitting || !isValid}>
        {submitting ? 'Submitting...' : 'Submit Scan Job'}
      </button>
    </form>
  );
}
