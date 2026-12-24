/** Anthropic'ten canlı model listesi ve (Admin anahtarıyla) harcama bilgisi. */
import { getAdminKey, getApiKey, getSettings, MODELS } from './store';

export interface ModelInfo { id: string; label: string }

const g = globalThis as any;

export async function listModels(force = false): Promise<{ models: ModelInfo[]; live: boolean; error?: string }> {
  const fallback = MODELS as ModelInfo[];
  const key = getApiKey();
  if (!key) return { models: fallback, live: false };
  if (!force && g.__aiModels && Date.now() - g.__aiModels.at < 10 * 60_000 && g.__aiModels.key === key.slice(-8)) return { models: g.__aiModels.models, live: true };
  try {
    const out: ModelInfo[] = [];
    let after: string | undefined;
    for (let i = 0; i < 5; i++) {
      const url = new URL('https://api.anthropic.com/v1/models');
      url.searchParams.set('limit', '100');
      if (after) url.searchParams.set('after_id', after);
      const res = await fetch(url, { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(15_000) });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || `HTTP ${res.status}`);
      for (const m of json.data || []) out.push({ id: m.id, label: m.display_name ? `${m.display_name} (${m.id})` : m.id });
      if (!json.has_more || !json.last_id) break;
      after = json.last_id;
    }
    if (!out.length) return { models: fallback, live: false };
    g.__aiModels = { at: Date.now(), key: key.slice(-8), models: out };
    return { models: out, live: true };
  } catch (e: any) {
    return { models: fallback, live: false, error: e.message };
  }
}

export interface Billing {
  available: boolean;
  reason?: string;
  monthUsd?: number;
  sinceUsd?: number;
  creditUsd?: number;
  creditSince?: string;
  remainingUsd?: number;
}

async function costSince(adminKey: string, startISO: string): Promise<number> {
  let total = 0;
  let page: string | undefined;
  for (let i = 0; i < 40; i++) {
    const url = new URL('https://api.anthropic.com/v1/organizations/cost_report');
    url.searchParams.set('starting_at', startISO);
    url.searchParams.set('bucket_width', '1d');
    url.searchParams.set('limit', '31');
    if (page) url.searchParams.set('page', page);
    const res = await fetch(url, { headers: { 'x-api-key': adminKey, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(20_000) });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'Admin API anahtarı geçersiz veya yetkisiz.' : json?.error?.message || `HTTP ${res.status}`);
    for (const b of json.data || []) for (const r of b.results || []) total += Number(r.amount) || 0;
    if (!json.has_more || !json.next_page) break;
    page = json.next_page;
  }
  return total / 100; // tutarlar sent cinsinden
}

/** Anthropic kalan krediyi API'den vermez; harcama Admin anahtarıyla okunur, kalan = girilen kredi − harcama. */
export async function getBilling(): Promise<Billing> {
  const s = getSettings();
  const ak = getAdminKey();
  if (!ak) return { available: false, reason: 'Harcamayı görmek için Admin API anahtarı ekleyin.' };
  try {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const monthUsd = await costSince(ak, monthStart);
    const out: Billing = { available: true, monthUsd };
    if (s.creditUsd && s.creditSince) {
      const sinceUsd = await costSince(ak, `${s.creditSince}T00:00:00Z`);
      out.sinceUsd = sinceUsd; out.creditUsd = s.creditUsd; out.creditSince = s.creditSince;
      out.remainingUsd = Math.max(0, s.creditUsd - sinceUsd);
    }
    return out;
  } catch (e: any) {
    return { available: false, reason: e.message };
  }
}
