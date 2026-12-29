import type { BfsStep, GraphPreset } from '../bfs/types';

export interface BfsTraceApiResponse {
  presetId: string;
  startId: string;
  preset: GraphPreset;
  totalSteps: number;
  outputOrder: string[];
  outputSequence: string;
  steps: BfsStep[];
}

function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw;
    }
  } catch {
    // Ignore malformed base URL and fall back to same-origin relative path
  }
  return '';
}

function buildApiUrl(path: string): string {
  const base = getApiBaseUrl();
  return `${base}${path}`;
}

export async function fetchGraphPresets(signal?: AbortSignal): Promise<GraphPreset[]> {
  const res = await fetch(buildApiUrl('/api/presets'), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Presets request failed (${res.status})`);
  }
  const data = (await res.json()) as { presets?: GraphPreset[] };
  if (!Array.isArray(data.presets) || data.presets.length === 0) {
    throw new Error('Empty presets response');
  }
  return data.presets;
}

export async function fetchBfsTrace(
  presetId: string,
  startId: string,
  signal?: AbortSignal,
): Promise<BfsTraceApiResponse> {
  const res = await fetch(buildApiUrl('/api/bfs/trace'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ presetId, startId }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`BFS trace request failed (${res.status})`);
  }
  const data = (await res.json()) as BfsTraceApiResponse;
  if (!Array.isArray(data.steps) || data.steps.length === 0) {
    throw new Error('Invalid BFS trace response');
  }
  return data;
}
