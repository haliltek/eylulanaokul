/** Otomasyon çalıştırıcı, zamanlayıcı (dakikalık kontrol) ve olay tetikleyicileri. */
import db from '../db';
import { allEdit } from '../perms';
import { runAgent } from './agent';
import { toolsFor, type ToolCtx } from './tools';
import { getSettings, uid } from './store';
import { SOURCES, addRun, describeTrigger, getAutomation, listAutomations, nextRun, patchAutomation, type Automation, type EventName, type RunRecord } from './autoStore';

const g = globalThis as any;
g.__aiRunning ??= new Set<string>();
g.__aiDepth ??= 0;

export const insideAutomation = (): boolean => g.__aiDepth > 0;

function brief(items: any[], n = 8) {
  return items.slice(0, n);
}

/** Otomasyonun "bakacağı" kaynaklardan kısa bir durum özeti hazırlar (ayrıntıyı AI araçlarla çeker). */
async function snapshot(a: Automation): Promise<string> {
  const s = await db.getStore();
  const lines: string[] = [];
  for (const src of a.sources) {
    const label = SOURCES.find((x) => x.key === src)?.label || src;
    if (src === 'leads') lines.push(`- ${label}: toplam ${s.crmLeads.length}, yeni durumda ${s.crmLeads.filter((l) => l.status === 'yeni').length}`);
    if (src === 'job_applications') lines.push(`- ${label}: toplam ${s.jobApplications.length}, incelemede ${s.jobApplications.filter((x) => x.status === 'inceleniyor').length}`);
    if (src === 'blog') lines.push(`- ${label}: ${s.blog.posts.length} yazı (${s.blog.posts.filter((p) => p.status === 'draft').length} taslak); son başlıklar: ${brief(s.blog.posts, 6).map((p) => p.title).join(' | ')}`);
    if (src === 'media') lines.push(`- ${label}: ${s.mediaLibrary.length} dosya`);
    if (src === 'meals') lines.push(`- ${label}: menü ve ders programı verisi mevcut (get_site_data ile alınır)`);
    if (src === 'pages') lines.push(`- ${label}: get_page_content ile okunur`);
  }
  return lines.join('\n') || '(kaynak seçilmedi)';
}

export async function runAutomation(a: Automation, opts: { trigger: RunRecord['trigger']; by?: string; payload?: unknown }): Promise<RunRecord> {
  const startedAt = new Date().toISOString();
  const rec: RunRecord = { id: uid('run'), automationId: a.id, automationName: a.name, trigger: opts.trigger, startedAt, finishedAt: startedAt, status: 'success', summary: '', steps: [], tokens: 0, by: opts.by };
  if (g.__aiRunning.has(a.id)) {
    rec.status = 'skipped'; rec.summary = 'Bu otomasyon zaten çalışıyor.';
    return rec;
  }
  g.__aiRunning.add(a.id);
  g.__aiDepth++;
  try {
    const settings = getSettings();
    const ctx: ToolCtx = { mode: 'automation', who: `otomasyon:${a.name}`, automation: a, settings, perms: allEdit() };
    const tools = toolsFor(ctx);
    const now = new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'full', timeStyle: 'short' });
    const system = [
      'Sen Eylül Çocuk Akademisi (Kars) web sitesinin yönetim panelinde çalışan otomasyon asistanısın. Görevini insan müdahalesi olmadan, kendi başına ve güvenle yaparsın.',
      settings.extraInstructions,
      'Kurallar: Yalnızca sana verilen araçları kullan. Emin olmadığın veya riskli bir şeyi yapma; bunun yerine sonucu raporla. Yazılan içerik Türkçe, doğru ve velilere uygun olmalı. Kişisel verileri yanıt metnine kopyalama. İş bitince en fazla 6 cümlelik, ne yaptığını ve ne bulduğunu anlatan bir rapor yaz.',
      `Şu an: ${now} (Türkiye saati).`,
    ].join('\n\n');
    const user = [
      `Otomasyon: ${a.name}`, `Tetikleyici: ${describeTrigger(a.trigger)} (${opts.trigger})`,
      `\nGÖREV:\n${a.instructions}`,
      `\nBAKABİLECEĞİN KAYNAKLAR:\n${await snapshot(a)}`,
      opts.payload ? `\nTETİKLEYEN OLAY VERİSİ:\n${JSON.stringify(opts.payload).slice(0, 3000)}` : '',
    ].join('\n');
    const r = await runAgent({ system, messages: [{ role: 'user', content: user }], tools, ctx, maxSteps: settings.maxToolSteps });
    rec.summary = r.text || '(Rapor üretilmedi)';
    rec.steps = r.steps;
    rec.tokens = r.tokens;
    if (r.steps.some((s) => !s.ok)) rec.status = 'success';
  } catch (e: any) {
    rec.status = 'error';
    rec.summary = e.message || String(e);
  } finally {
    g.__aiDepth--;
    g.__aiRunning.delete(a.id);
    rec.finishedAt = new Date().toISOString();
    addRun(rec);
    const cur = getAutomation(a.id);
    if (cur) patchAutomation(a.id, { lastRunAt: rec.finishedAt, lastStatus: rec.status, ...(cur.enabled && cur.trigger.type === 'schedule' && opts.trigger !== 'manual' ? {} : {}) });
  }
  return rec;
}

/** Zamanlı otomasyonlardan vakti gelenleri çalıştırır (dakikalık). */
export async function tick(): Promise<void> {
  const now = Date.now();
  for (const a of listAutomations()) {
    if (!a.enabled || a.trigger.type !== 'schedule') continue;
    if (!a.nextRunAt) { patchAutomation(a.id, { nextRunAt: nextRun(a.trigger) || undefined }); continue; }
    if (new Date(a.nextRunAt).getTime() <= now) {
      // Önce bir sonraki zamanı yaz: çift tetiklemeyi önler
      patchAutomation(a.id, { nextRunAt: nextRun(a.trigger) || undefined });
      runAutomation(a, { trigger: 'schedule' }).catch((e) => console.error('[ai] zamanlı çalıştırma hatası', e));
    }
  }
}

export function startScheduler(): void {
  if (g.__aiScheduler) return;
  g.__aiScheduler = setInterval(() => tick().catch((e) => console.error('[ai] tick', e)), 30_000);
  g.__aiScheduler.unref?.();
  console.log('[ai] Otomasyon zamanlayıcısı başladı.');
}

/** Olay tetikleyici: otomasyon çalışırken oluşan olaylar yok sayılır (sonsuz döngü koruması). */
export async function fireEvent(event: EventName, payload: unknown): Promise<void> {
  if (insideAutomation()) return;
  for (const a of listAutomations()) {
    if (a.enabled && a.trigger.type === 'event' && a.trigger.event === event) {
      runAutomation(a, { trigger: 'event', payload }).catch((e) => console.error('[ai] olay çalıştırma hatası', e));
    }
  }
}
