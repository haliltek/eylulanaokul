'use client';

/**
 * Form gönderimi, kampanya kaynağı (UTM / gclid / fbclid) takibi ve dataLayer olayları.
 * dataLayer'a ad, telefon gibi kişisel veriler GÖNDERİLMEZ.
 */
import type { LeadAttribution } from '@/types/cms';

export const ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'] as const;
const KEY = 'ev_attr';
const TTL_MS = 90 * 24 * 60 * 60 * 1000;

declare global {
  interface Window { dataLayer?: unknown[] }
}

/** dataLayer'a olay ekler (Tag Manager yüklenmemiş olsa da kuyrukta bekler). */
export function dlPush(event: Record<string, unknown>) {
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(event);
  } catch { /* sessiz */ }
}

function read(): (LeadAttribution & { at?: number }) | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object' || (v.at && Date.now() - v.at > TTL_MS)) return null;
    return v;
  } catch { return null; }
}

/**
 * Sayfa açılışında çağrılır: adreste kampanya parametresi varsa saklar (son tıklanan reklam geçerli olur);
 * hiç kayıt yoksa ilk giriş sayfasını ve geldiği siteyi saklar.
 */
export function captureAttribution() {
  try {
    const q = new URLSearchParams(window.location.search);
    const found: LeadAttribution = {};
    for (const k of ATTR_KEYS) {
      const v = q.get(k);
      if (v) found[k] = v.slice(0, 200);
    }
    let ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch { ref = ''; }
    if (ref === window.location.hostname) ref = '';
    const existing = read();
    if (Object.keys(found).length || !existing) {
      const rec = { ...found, landingPage: window.location.pathname, referrer: ref, at: Date.now() };
      window.localStorage.setItem(KEY, JSON.stringify(rec));
    }
  } catch { /* sessiz */ }
}

export function getAttribution(): LeadAttribution {
  const v = read();
  if (!v) return {};
  const { at: _at, ...rest } = v;
  return rest;
}

export function newEventId(): string {
  try {
    if (crypto?.randomUUID) return crypto.randomUUID();
  } catch { /* eski tarayıcı */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface LeadResult { ok: boolean; error?: string; eventId?: string }

/**
 * Formu sunucuya POST eder; başarılı yanıt gelince dataLayer'a generate_lead olayı eklenir.
 */
export async function submitLead(formName: string, fields: Record<string, unknown>): Promise<LeadResult> {
  const eventId = newEventId();
  try {
    const res = await fetch('/api/crm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...fields, formName, eventId, attribution: getAttribution() }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) return { ok: false, error: json.error || 'Gönderim tamamlanamadı. Lütfen tekrar deneyin.' };
    const id = json.eventId || eventId;
    dlPush({ event: 'generate_lead', form_name: formName, event_id: id });
    return { ok: true, eventId: id };
  } catch {
    return { ok: false, error: 'Bağlantı hatası. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.' };
  }
}
