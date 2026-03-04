'use client';

import { useMemo, useState } from 'react';

type CreateModelConfigPayload = {
  provider: string;
  model_name: string;
  auth_type: 'api_key' | 'router_key';
  secret_value: string;
  is_active: boolean;
};

type Props = {
  submitting: boolean;
  onSubmit: (payload: CreateModelConfigPayload) => Promise<void>;
};

export function ModelConfigForm({ submitting, onSubmit }: Props) {
  const [provider, setProvider] = useState('anthropic');
  const [modelName, setModelName] = useState('claude-sonnet-4-5');
  const [authType, setAuthType] = useState<'api_key' | 'router_key'>('api_key');
  const [secretValue, setSecretValue] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isValid = useMemo(() => {
    return provider.trim().length > 0 && modelName.trim().length > 0 && secretValue.trim().length > 0;
  }, [provider, modelName, secretValue]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!isValid) {
      setError('Provider, model name, and secret are required.');
      return;
    }

    try {
      await onSubmit({
        provider: provider.trim(),
        model_name: modelName.trim(),
        auth_type: authType,
        secret_value: secretValue,
        is_active: isActive,
      });

      setSecretValue('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create model config');
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 10, marginBottom: 20 }}>
      <h3 style={{ marginBottom: 0 }}>Create Model Config</h3>

      <label>
        Provider
        <input value={provider} onChange={(e) => setProvider(e.target.value)} style={{ width: '100%', marginTop: 4 }} />
      </label>

      <label>
        Model Name
        <input value={modelName} onChange={(e) => setModelName(e.target.value)} style={{ width: '100%', marginTop: 4 }} />
      </label>

      <label>
        Auth Type
        <select value={authType} onChange={(e) => setAuthType(e.target.value as 'api_key' | 'router_key')} style={{ width: '100%', marginTop: 4 }}>
          <option value="api_key">api_key</option>
          <option value="router_key">router_key</option>
        </select>
      </label>

      <label>
        Secret Value
        <input
          type="password"
          value={secretValue}
          onChange={(e) => setSecretValue(e.target.value)}
          placeholder="sk-..."
          style={{ width: '100%', marginTop: 4 }}
        />
      </label>

      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        Set as active
      </label>

      {error ? <p style={{ color: '#ff9b9b', margin: 0 }}>{error}</p> : null}

      <button type="submit" disabled={submitting || !isValid}>
        {submitting ? 'Creating...' : 'Create Config'}
      </button>
    </form>
  );
}
