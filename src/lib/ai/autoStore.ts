/** Otomasyon tanımları, çalışma kayıtları ve zamanlama hesabı. */
import { readJson, writeJson, uid } from './store';
import { can, type PermMap } from '../perms';

export type EventName = 'lead.created' | 'job.applied' | 'blog.published';
export type SourceKey = 'leads' | 'job_applications' | 'blog' | 'media' | 'meals' | 'pages';
export type ActionKey = 'blog_write' | 'blog_publish' | 'content_edit' | 'lead_update';

export const EVENTS: { key: EventName; label: string }[] = [
  { key: 'lead.created', label: 'Yeni veli formu / ön kayıt geldiğinde' },
  { key: 'job.applied', label: 'Yeni iş başvurusu geldiğinde' },
  { key: 'blog.published', label: 'Bir blog yazısı yayınlandığında' },
];

/** Otomasyonun "neye bakacağı": ilgili veri kaynağı ve gereken yetki */
export const SOURCES: { key: SourceKey; label: string; mod: 'messages' | 'blog' | 'media' | 'meals' | 'cms' }[] = [
  { key: 'leads', label: 'Veli formları / ön kayıtlar', mod: 'messages' },
  { key: 'job_applications', label: 'İş başvuruları (personel adayları)', mod: 'messages' },
  { key: 'blog', label: 'Blog yazıları', mod: 'blog' },
  { key: 'media', label: 'Medya kütüphanesi', mod: 'media' },
  { key: 'meals', label: 'Yemek menüsü ve ders programı', mod: 'meals' },
  { key: 'pages', label: 'Site sayfa içerikleri', mod: 'cms' },
];

/** Otomasyonun "ne yapabileceği" (yazma yetkileri) ve gereken kullanıcı yetkisi */
export const ACTIONS: { key: ActionKey; label: string; mod: 'blog' | 'cms' | 'messages'; risk: string }[] = [
  { key: 'blog_write', label: 'Blog taslağı oluşturabilir / düzenleyebilir', mod: 'blog', risk: 'Düşük: taslak olarak kalır' },
  { key: 'blog_publish', label: 'Blog yazısını doğrudan yayınlayabilir', mod: 'blog', risk: 'Yüksek: sitede hemen yayınlanır' },
  { key: 'content_edit', label: 'Sayfa metinlerini değiştirebilir', mod: 'cms', risk: 'Yüksek: canlı site metni değişir' },
  { key: 'lead_update', label: 'Veli kaydının durum/notunu güncelleyebilir', mod: 'messages', risk: 'Orta' },
];

export interface Trigger {
  type: 'schedule' | 'event' | 'manual';
  frequency?: 'interval' | 'daily' | 'weekly' | 'monthly';
  everyMinutes?: number;
  /** HH:MM (Türkiye saati) */
  time?: string;
  /** 0 = Pazar … 6 = Cumartesi */
  weekdays?: number[];
  monthDay?: number;
  event?: EventName;
}

export interface Automation {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  trigger: Trigger;
  /** Doğal dilde görev tarifi: ne yapacak */
  instructions: string;
  sources: SourceKey[];
  actions: ActionKey[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string;
  lastStatus?: 'success' | 'error' | 'skipped';
  nextRunAt?: string;
}

export interface RunRecord {
  id: string;
  automationId: string;
  automationName: string;
  trigger: 'schedule' | 'event' | 'manual';
  startedAt: string;
  finishedAt: string;
  status: 'success' | 'error' | 'skipped';
  summary: string;
  steps: { tool: string; ok: boolean; note: string }[];
  tokens: number;
  by?: string;
}

const FILE = 'ai-automations.json';
const RUNS = 'ai-runs.json';

export const listAutomations = (): Automation[] => readJson<Automation[]>(FILE, []);
const saveAll = (a: Automation[]) => writeJson(FILE, a);
export const getAutomation = (id: string) => listAutomations().find((a) => a.id === id) || null;

export function listRuns(automationId?: string, limit = 50): RunRecord[] {
  const all = readJson<RunRecord[]>(RUNS, []);
  return (automationId ? all.filter((r) => r.automationId === automationId) : all).slice(0, limit);
}

export function addRun(r: RunRecord): void {
  const all = readJson<RunRecord[]>(RUNS, []);
  all.unshift(r);
  writeJson(RUNS, all.slice(0, 300));
}

// ------------------------------------------------------------ ZAMANLAMA (Türkiye UTC+3, yaz saati yok)
const TR_OFFSET = 3 * 3600_000;

/** from'dan SONRAKİ ilk çalışma anı (ISO) veya null */
export function nextRun(t: Trigger, from = new Date()): string | null {
  if (t.type !== 'schedule') return null;
  if (t.frequency === 'interval') {
    const m = Math.max(15, Math.floor(t.everyMinutes || 60));
    return new Date(from.getTime() + m * 60_000).toISOString();
  }
  const [hh, mm] = (t.time || '09:00').split(':').map((x) => parseInt(x, 10));
  const H = Number.isFinite(hh) ? hh : 9;
  const M = Number.isFinite(mm) ? mm : 0;
  const local = new Date(from.getTime() + TR_OFFSET);
  const y = local.getUTCFullYear(), mo = local.getUTCMonth(), d = local.getUTCDate();
  for (let off = 0; off < 400; off++) {
    const candLocal = new Date(Date.UTC(y, mo, d + off, H, M, 0));
    const real = candLocal.getTime() - TR_OFFSET;
    if (real <= from.getTime()) continue;
    const dow = candLocal.getUTCDay();
    const dom = candLocal.getUTCDate();
    if (t.frequency === 'daily') return new Date(real).toISOString();
    if (t.frequency === 'weekly' && (t.weekdays?.length ? t.weekdays : [1]).includes(dow)) return new Date(real).toISOString();
    if (t.frequency === 'monthly') {
      const last = new Date(Date.UTC(candLocal.getUTCFullYear(), candLocal.getUTCMonth() + 1, 0)).getUTCDate();
      if (dom === Math.min(t.monthDay || 1, last)) return new Date(real).toISOString();
    }
  }
  return null;
}

export function describeTrigger(t: Trigger): string {
  const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  if (t.type === 'manual') return 'Yalnızca elle çalıştırılır';
  if (t.type === 'event') return EVENTS.find((e) => e.key === t.event)?.label || 'Olay bazlı';
  if (t.frequency === 'interval') return `Her ${t.everyMinutes} dakikada bir`;
  if (t.frequency === 'daily') return `Her gün ${t.time}`;
  if (t.frequency === 'weekly') return `Her hafta ${(t.weekdays || []).map((d) => days[d]).join(', ')} ${t.time}`;
  return `Her ayın ${t.monthDay}. günü ${t.time}`;
}

// ------------------------------------------------------------ DOĞRULAMA & KAYIT
function cleanTrigger(raw: any): Trigger {
  const type = ['schedule', 'event', 'manual'].includes(raw?.type) ? raw.type : 'manual';
  const t: Trigger = { type };
  if (type === 'schedule') {
    t.frequency = ['interval', 'daily', 'weekly', 'monthly'].includes(raw.frequency) ? raw.frequency : 'daily';
    if (t.frequency === 'interval') t.everyMinutes = Math.min(10080, Math.max(15, Math.floor(Number(raw.everyMinutes) || 60)));
    else {
      t.time = /^\d{1,2}:\d{2}$/.test(raw.time || '') ? raw.time : '09:00';
      if (t.frequency === 'weekly') {
        const w = (Array.isArray(raw.weekdays) ? raw.weekdays : [1]).map(Number).filter((n: number) => n >= 0 && n <= 6);
        t.weekdays = w.length ? Array.from(new Set<number>(w)).sort() : [1];
      }
      if (t.frequency === 'monthly') t.monthDay = Math.min(31, Math.max(1, Math.floor(Number(raw.monthDay) || 1)));
    }
  }
  if (type === 'event') {
    t.event = EVENTS.some((e) => e.key === raw.event) ? raw.event : 'lead.created';
  }
  return t;
}

/** Oluşturan kullanıcının, otomasyona verdiği kaynak/eylem yetkilerine kendisinin de sahip olması gerekir. */
export function assertGrantable(a: Pick<Automation, 'sources' | 'actions'>, perms: PermMap): void {
  for (const s of a.sources) {
    const def = SOURCES.find((x) => x.key === s)!;
    if (!can(perms, def.mod, 'view')) throw new Error(`“${def.label}” kaynağını kullanma yetkiniz yok.`);
  }
  for (const k of a.actions) {
    const def = ACTIONS.find((x) => x.key === k)!;
    if (!can(perms, def.mod, 'edit')) throw new Error(`“${def.label}” yetkisini verebilmek için ilgili modülde düzenleme yetkiniz olmalı.`);
  }
}

export function saveAutomation(input: any, by: string, perms: PermMap): Automation {
  const name = String(input?.name || '').trim();
  const instructions = String(input?.instructions || '').trim();
  if (!name) throw new Error('Otomasyon adı zorunludur.');
  if (instructions.length < 10) throw new Error('Görev tarifi (ne yapacağı) en az 10 karakter olmalıdır.');
  const sources = (Array.isArray(input.sources) ? input.sources : []).filter((s: string) => SOURCES.some((x) => x.key === s)) as SourceKey[];
  const actions = (Array.isArray(input.actions) ? input.actions : []).filter((s: string) => ACTIONS.some((x) => x.key === s)) as ActionKey[];
  if (actions.includes('blog_publish') && !actions.includes('blog_write')) actions.push('blog_write');
  assertGrantable({ sources, actions }, perms);

  const all = listAutomations();
  const now = new Date().toISOString();
  const trigger = cleanTrigger(input.trigger);
  const existing = input.id ? all.find((a) => a.id === input.id) : null;
  if (input.id && !existing) throw new Error('Otomasyon bulunamadı.');
  const next: Automation = {
    ...(existing || { id: uid('auto'), createdBy: by, createdAt: now }),
    name: name.slice(0, 120),
    description: String(input.description || '').slice(0, 500),
    enabled: input.enabled !== false,
    trigger,
    instructions: instructions.slice(0, 6000),
    sources,
    actions,
    updatedAt: now,
  } as Automation;
  next.nextRunAt = next.enabled ? nextRun(trigger) || undefined : undefined;
  saveAll(existing ? all.map((a) => (a.id === next.id ? next : a)) : [next, ...all]);
  return next;
}

export function patchAutomation(id: string, patch: Partial<Automation>): void {
  const all = listAutomations();
  const i = all.findIndex((a) => a.id === id);
  if (i < 0) return;
  all[i] = { ...all[i], ...patch };
  saveAll(all);
}

export function setEnabled(id: string, enabled: boolean): Automation | null {
  const a = getAutomation(id);
  if (!a) return null;
  patchAutomation(id, { enabled, nextRunAt: enabled ? nextRun(a.trigger) || undefined : undefined });
  return getAutomation(id);
}

export function deleteAutomation(id: string): void {
  saveAll(listAutomations().filter((a) => a.id !== id));
}
