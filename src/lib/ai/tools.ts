/**
 * AI araçları. Sohbette araçlar, konuşan kullanıcının rol yetkileriyle; otomasyonlarda ise otomasyona
 * tanımlı kaynak/eylem izinleriyle sınırlıdır. Hiçbir araç silme veya sunucu dosyasına yazma yapmaz;
 * kod değişiklikleri yalnızca "öneri" olarak kaydedilir ve insan onayı gerekir.
 */
import db from '../db';
import { PAGE_META, isPageKey } from '../../data/content';
import { blogSeoChecks } from '../seo';
import { can, type PermMap } from '../perms';
import type { ToolDef } from './claude';
import { getSettings, type AiSettings } from './store';
import { ACTIONS, SOURCES, deleteAutomation, describeTrigger, getAutomation, listAutomations, saveAutomation, type Automation } from './autoStore';
import { createProposal } from './codeStore';
import { checkPath, githubReady, readRepoFile } from './devops';

export interface ToolCtx {
  mode: 'chat' | 'automation';
  who: string;
  perms?: PermMap;
  automation?: Automation;
  settings: AiSettings;
}

interface Tool {
  def: ToolDef;
  /** Bu bağlamda araç kullanılabilir mi? */
  allowed: (c: ToolCtx) => boolean;
  run: (args: any, c: ToolCtx) => Promise<unknown>;
}

const chatCan = (mod: Parameters<typeof can>[1], lvl: 'view' | 'edit') => (c: ToolCtx) => c.mode === 'chat' && !!c.perms && can(c.perms, mod, lvl);
const autoSrc = (...keys: string[]) => (c: ToolCtx) => !!c.automation && keys.some((k) => (c.automation!.sources as string[]).includes(k));
const autoAct = (...keys: string[]) => (c: ToolCtx) => !!c.automation && keys.some((k) => (c.automation!.actions as string[]).includes(k));
const readOr = (mod: Parameters<typeof can>[1], ...src: string[]) => (c: ToolCtx) => chatCan(mod, 'view')(c) || autoSrc(...src)(c);

const clip = (s: unknown, n = 400) => String(s ?? '').slice(0, n);
const maskName = (n: string) => n.split(/\s+/).map((w, i) => (i === 0 ? w : w.slice(0, 1) + '.')).join(' ');
const maskPhone = (p: string) => (p.length > 4 ? p.slice(0, 2) + '•'.repeat(p.length - 4) + p.slice(-2) : '••');
const maskEmail = (e?: string) => (e ? e.replace(/^(.).*(@.*)$/, '$1•••$2') : '');

/** Ağaçtaki tüm metin yapraklarını "yol: değer" olarak düzleştirir */
function flatten(v: any, prefix = '', out: { path: string; text: string }[] = []) {
  if (typeof v === 'string') out.push({ path: prefix, text: v });
  else if (Array.isArray(v)) v.forEach((x, i) => flatten(x, prefix ? `${prefix}.${i}` : String(i), out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) flatten(x, prefix ? `${prefix}.${k}` : k, out);
  return out;
}

const TOOLS: Tool[] = [
  // ------------------------------------------------------------- OKUMA
  {
    def: { name: 'list_blog_posts', description: 'Blog yazılarını listeler (id, başlık, durum, kategori, tarih).', input_schema: { type: 'object', properties: { status: { type: 'string', enum: ['published', 'draft'] }, limit: { type: 'number' } } } },
    allowed: readOr('blog', 'blog'),
    async run(a) {
      const posts = (await db.getBlogData()).posts.filter((p) => !a.status || p.status === a.status).slice(0, Math.min(50, a.limit || 20));
      return posts.map((p) => ({ id: p.id, title: p.title, status: p.status, category: p.category, publishedAt: p.publishedAt, excerpt: clip(p.excerpt, 160) }));
    },
  },
  {
    def: { name: 'get_blog_post', description: 'Tek bir blog yazısının tam içeriğini getirir.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
    allowed: readOr('blog', 'blog'),
    async run(a) {
      const p = (await db.getBlogData()).posts.find((x) => x.id === a.id);
      if (!p) throw new Error('Yazı bulunamadı.');
      return p;
    },
  },
  {
    def: { name: 'list_leads', description: 'Veli formlarını / ön kayıtları listeler (en yeni önce). Kişisel veriler ayarlara göre maskelenir.', input_schema: { type: 'object', properties: { status: { type: 'string' }, limit: { type: 'number' } } } },
    allowed: readOr('messages', 'leads'),
    async run(a, c) {
      const share = c.settings.sharePersonalData;
      const leads = (await db.getCrmLeads(a.status)).slice(0, Math.min(50, a.limit || 20));
      return leads.map((l) => ({
        id: l.id, status: l.status, createdAt: l.createdAt, source: l.source, form: l.formName,
        parent: share ? l.parentName : maskName(l.parentName), phone: share ? l.phone : maskPhone(l.phone), email: share ? l.email : maskEmail(l.email),
        childAge: l.childAge, desiredClass: l.desiredClass, notes: clip(l.notes, 300), scheduledVisitDate: l.scheduledVisitDate,
      }));
    },
  },
  {
    def: { name: 'list_job_applications', description: 'İş başvurularını (personel adayları) listeler. Kişisel veriler ayarlara göre maskelenir.', input_schema: { type: 'object', properties: { limit: { type: 'number' } } } },
    allowed: readOr('messages', 'job_applications'),
    async run(a, c) {
      const share = c.settings.sharePersonalData;
      const apps = (await db.getStore()).jobApplications.slice(0, Math.min(50, a.limit || 20));
      return apps.map((x) => ({
        id: x.id, position: x.positionTitle, status: x.status, appliedAt: x.appliedAt, experienceYears: x.experienceYears,
        candidate: share ? x.candidateName : maskName(x.candidateName), phone: share ? x.phone : maskPhone(x.phone), coverLetter: clip(x.coverLetter, 300),
      }));
    },
  },
  {
    def: { name: 'list_media', description: 'Medya kütüphanesindeki dosyaları listeler (blog kapağı seçmek için url kullanılır).', input_schema: { type: 'object', properties: { limit: { type: 'number' } } } },
    allowed: readOr('media', 'media'),
    async run(a) {
      return (await db.getMediaItems()).slice(0, Math.min(60, a.limit || 30)).map((m) => ({ url: m.url, alt: m.altText, type: m.mimeType }));
    },
  },
  {
    def: { name: 'get_site_data', description: 'Yemek menüsü veya ders programı gibi site verilerini getirir.', input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['meals', 'course_schedule'] } }, required: ['kind'] } },
    allowed: readOr('meals', 'meals'),
    async run(a) {
      const s = await db.getStore();
      return a.kind === 'meals' ? s.monthlyMealList : s.courseSchedule;
    },
  },
  {
    def: {
      name: 'get_page_content',
      description: `Bir site sayfasının düzenlenebilir metinlerini "yol: metin" listesi olarak getirir. Sayfa anahtarları: ${PAGE_META.map((p) => p.key).join(', ')}.`,
      input_schema: { type: 'object', properties: { page: { type: 'string' } }, required: ['page'] },
    },
    allowed: readOr('cms', 'pages'),
    async run(a) {
      if (!isPageKey(a.page)) throw new Error('Bilinmeyen sayfa anahtarı.');
      const flat = flatten(await db.getPage(a.page)).filter((x) => x.text.trim() && !/^(https?:|\/|#)/.test(x.text));
      let out = '', n = 0;
      for (const f of flat) { const line = `${f.path}: ${clip(f.text, 300)}\n`; if (out.length + line.length > 12000) break; out += line; n++; }
      return { page: a.page, shown: n, total: flat.length, text: out };
    },
  },

  // ------------------------------------------------------------- YAZMA
  {
    def: {
      name: 'create_blog_post',
      description: 'Yeni blog yazısı oluşturur. Varsayılan durum taslaktır. paragraphs: her öğe bir paragraf (düz metin, markdown yok).',
      input_schema: {
        type: 'object',
        properties: {
          title: { type: 'string' }, excerpt: { type: 'string', description: '1-2 cümlelik özet' },
          paragraphs: { type: 'array', items: { type: 'string' } }, category: { type: 'string' },
          status: { type: 'string', enum: ['draft', 'published'] }, coverImage: { type: 'string', description: 'list_media çıktısındaki url' },
          focusKeyword: { type: 'string' }, metaTitle: { type: 'string' }, metaDescription: { type: 'string' },
        },
        required: ['title', 'excerpt', 'paragraphs'],
      },
    },
    allowed: (c) => chatCan('blog', 'edit')(c) || autoAct('blog_write', 'blog_publish')(c),
    async run(a, c) {
      let status: 'draft' | 'published' = 'draft';
      if (a.status === 'published') {
        const ok = c.mode === 'chat' ? true : c.settings.allowAutoPublish && c.automation!.actions.includes('blog_publish');
        if (!ok) throw new Error('Doğrudan yayınlama bu bağlamda kapalı; yazı taslak olarak kaydedilmelidir.');
        status = 'published';
      }
      const paragraphs: string[] = (Array.isArray(a.paragraphs) ? a.paragraphs : []).map((p: unknown) => String(p).trim()).filter(Boolean);
      if (paragraphs.length < 3) throw new Error('En az 3 paragraf gerekli.');
      const post: any = {
        title: clip(a.title, 160), excerpt: clip(a.excerpt, 400), content: paragraphs, category: a.category || 'Çocuk Gelişimi', status,
        ...(a.coverImage ? { coverImage: String(a.coverImage) } : {}),
        author: 'Eylül Çocuk Akademisi',
        readTime: `${Math.max(1, Math.round(paragraphs.join(' ').split(/\s+/).length / 200))} dk`,
        seo: { focusKeyword: a.focusKeyword || a.title, metaTitle: a.metaTitle || `${clip(a.title, 45)} | Eylül Çocuk Akademisi`, metaDescription: a.metaDescription || clip(a.excerpt, 160), seoScore: 0 },
      };
      post.seo.seoScore = blogSeoChecks(post).score;
      const saved = await db.saveBlogPost(post);
      return { id: saved.id, slug: saved.slug, status: saved.status, seoScore: saved.seo?.seoScore };
    },
  },
  {
    def: {
      name: 'update_blog_post',
      description: 'Var olan bir blog yazısının alanlarını günceller (yayın durumu değişimi hariç, o için publish_blog_post kullanılır).',
      input_schema: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, excerpt: { type: 'string' }, paragraphs: { type: 'array', items: { type: 'string' } }, category: { type: 'string' }, coverImage: { type: 'string' } }, required: ['id'] },
    },
    allowed: (c) => chatCan('blog', 'edit')(c) || autoAct('blog_write', 'blog_publish')(c),
    async run(a) {
      const cur = (await db.getBlogData()).posts.find((p) => p.id === a.id);
      if (!cur) throw new Error('Yazı bulunamadı.');
      const patch: any = { id: cur.id, title: a.title ? clip(a.title, 160) : cur.title };
      if (a.excerpt) patch.excerpt = clip(a.excerpt, 400);
      if (Array.isArray(a.paragraphs) && a.paragraphs.length) patch.content = a.paragraphs.map(String);
      if (a.category) patch.category = String(a.category);
      if (a.coverImage) patch.coverImage = String(a.coverImage);
      const saved = await db.saveBlogPost(patch);
      return { id: saved.id, status: saved.status };
    },
  },
  {
    def: { name: 'publish_blog_post', description: 'Bir taslak blog yazısını yayınlar.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
    allowed: (c) => chatCan('blog', 'edit')(c) || autoAct('blog_publish')(c),
    async run(a, c) {
      if (c.mode === 'automation' && !c.settings.allowAutoPublish) throw new Error('Otomasyonların doğrudan yayınlaması AI Ayarları’nda kapalı.');
      const cur = (await db.getBlogData()).posts.find((p) => p.id === a.id);
      if (!cur) throw new Error('Yazı bulunamadı.');
      const saved = await db.saveBlogPost({ id: cur.id, title: cur.title, status: 'published' });
      return { id: saved.id, status: saved.status };
    },
  },
  {
    def: {
      name: 'update_page_text',
      description: 'Bir site sayfasındaki MEVCUT bir metni değiştirir. path, get_page_content çıktısındaki yoldur (ör. hero.title). Yalnızca metin değerleri değiştirilebilir; yapı/görsel/bağlantı değişmez. Canlı siteyi etkiler.',
      input_schema: { type: 'object', properties: { page: { type: 'string' }, path: { type: 'string' }, value: { type: 'string' } }, required: ['page', 'path', 'value'] },
    },
    allowed: (c) => chatCan('cms', 'edit')(c) || autoAct('content_edit')(c),
    async run(a) {
      if (!isPageKey(a.page)) throw new Error('Bilinmeyen sayfa anahtarı.');
      if (/^(https?:|\/|#)/.test(String(a.value))) throw new Error('Bağlantı/yol değerleri bu araçla değiştirilemez.');
      const page: any = JSON.parse(JSON.stringify(await db.getPage(a.page)));
      const keys = String(a.path).split('.');
      let node: any = page;
      for (const k of keys.slice(0, -1)) { node = node?.[k]; if (node === undefined || node === null) throw new Error('Yol bulunamadı.'); }
      const last = keys[keys.length - 1];
      if (typeof node?.[last] !== 'string') throw new Error('Bu yol mevcut bir metne işaret etmiyor.');
      const before = node[last];
      node[last] = String(a.value).slice(0, 4000);
      await db.updatePage(a.page, page);
      return { page: a.page, path: a.path, before: clip(before, 200), after: clip(a.value, 200) };
    },
  },
  {
    def: { name: 'update_lead', description: 'Bir veli kaydının durumunu veya notunu günceller.', input_schema: { type: 'object', properties: { id: { type: 'string' }, status: { type: 'string' }, notes: { type: 'string' } }, required: ['id'] } },
    allowed: (c) => chatCan('messages', 'edit')(c) || autoAct('lead_update')(c),
    async run(a) {
      const updates: any = {};
      if (a.status) updates.status = String(a.status);
      if (a.notes) updates.notes = clip(a.notes, 2000);
      const r = await db.updateCrmLead(a.id, updates);
      if (!r) throw new Error('Kayıt bulunamadı.');
      return { id: r.id, status: r.status };
    },
  },

  // ------------------------------------------------------------- OTOMASYON YÖNETİMİ (yalnız sohbet)
  {
    def: { name: 'list_automations', description: 'Mevcut otomasyonları listeler.', input_schema: { type: 'object', properties: {} } },
    allowed: chatCan('ai', 'view'),
    async run() {
      return listAutomations().map((a) => ({ id: a.id, name: a.name, enabled: a.enabled, when: describeTrigger(a.trigger), sources: a.sources, actions: a.actions, lastStatus: a.lastStatus, nextRunAt: a.nextRunAt }));
    },
  },
  {
    def: {
      name: 'create_automation',
      description: `Yeni otomasyon oluşturur veya (id verilirse) günceller. Kaynaklar: ${SOURCES.map((s) => s.key).join(', ')}. Eylemler: ${ACTIONS.map((s) => s.key).join(', ')}. Yayınlama/metin değiştirme gibi riskli eylemleri yalnızca kullanıcı açıkça isterse ver; aksi halde blog_write (taslak) yeterlidir. trigger.type: schedule (frequency: interval|daily|weekly|monthly, time "HH:MM" Türkiye saati, weekdays 0=Pazar..6, monthDay, everyMinutes), event (event: lead.created|job.applied|blog.published) veya manual.`,
      input_schema: {
        type: 'object',
        properties: {
          id: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, enabled: { type: 'boolean' },
          instructions: { type: 'string', description: 'Otomasyon her çalıştığında yapay zekânın izleyeceği ayrıntılı görev tarifi' },
          trigger: { type: 'object' }, sources: { type: 'array', items: { type: 'string' } }, actions: { type: 'array', items: { type: 'string' } },
        },
        required: ['name', 'instructions', 'trigger'],
      },
    },
    allowed: chatCan('ai', 'edit'),
    async run(a, c) {
      const r = saveAutomation(a, c.who, c.perms!);
      return { id: r.id, name: r.name, when: describeTrigger(r.trigger), enabled: r.enabled, nextRunAt: r.nextRunAt };
    },
  },
  {
    def: { name: 'delete_automation', description: 'Bir otomasyonu siler. Yalnızca kullanıcı açıkça isterse kullan.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
    allowed: chatCan('ai', 'edit'),
    async run(a) {
      if (!getAutomation(a.id)) throw new Error('Otomasyon bulunamadı.');
      deleteAutomation(a.id);
      return { deleted: a.id };
    },
  },
  {
    def: { name: 'run_automation', description: 'Bir otomasyonu hemen çalıştırır ve sonucunu döner.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
    allowed: chatCan('ai', 'edit'),
    async run(a, c) {
      const au = getAutomation(a.id);
      if (!au) throw new Error('Otomasyon bulunamadı.');
      const { runAutomation } = await import('./runner');
      const r = await runAutomation(au, { trigger: 'manual', by: c.who });
      return { status: r.status, summary: r.summary };
    },
  },

  // ------------------------------------------------------------- KOD ÖNERİSİ (insan onayı gerekir)
  {
    def: {
      name: 'propose_site_code',
      description: 'Sitenin tüm ziyaretçi sayfalarına uygulanacak özel CSS ve/veya JavaScript önerisi hazırlar. HEMEN UYGULANMAZ: yetkili kullanıcı “Kod Önerileri” ekranında farkı görüp onaylayınca yayına girer ve geri alınabilir. css/js değerleri, mevcut özel kodun TAMAMININ yeni hâlidir (boş bırakılan alan değişmez).',
      input_schema: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string', description: 'Ne yaptığı, hangi sayfaları etkilediği, riskleri' }, css: { type: 'string' }, js: { type: 'string' } }, required: ['title', 'description'] },
    },
    allowed: (c) => c.mode === 'chat' && c.settings.allowCodeProposals && chatCan('ai', 'edit')(c),
    async run(a, c) {
      const p = createProposal({ kind: 'site_code', title: a.title, description: a.description, css: a.css, js: a.js }, c.who);
      return { proposalId: p.id, status: 'pending', note: 'Öneri onay bekliyor. Kullanıcı AI Otomasyon > Kod Önerileri sekmesinden onaylayabilir.' };
    },
  },
  {
    def: {
      name: 'read_repo_file',
      description: 'GitHub deposundaki (ana dal) bir dosyayı ya da klasörü okur. Kaynak kod değişikliği hazırlamadan ÖNCE değiştireceğin dosyaların güncel içeriğini mutlaka bununla oku; Dosya 10.000 karakterlik parçalar hâlinde gelir (nextOffset ile devam et); klasör yolu verirsen içeriğini listeler (örn. "src/components/views").',
      input_schema: { type: 'object', properties: { path: { type: 'string', description: 'Depo içi yol, örn. src/components/views/HomeView.tsx' }, offset: { type: 'number', description: 'Uzun dosyalarda kaldığın karakter (önceki yanıttaki nextOffset)' } }, required: ['path'] },
    },
    allowed: (c) => c.mode === 'chat' && c.settings.allowCodeProposals && chatCan('ai', 'edit')(c) && githubReady(),
    async run(a) {
      return await readRepoFile(String(a.path || ''), Number(a.offset) || 0);
    },
  },
  {
    def: {
      name: 'propose_source_patch',
      description: 'Sitenin kaynak kodunda (Next.js/React) yapılacak değişikliği hazırlar: her dosya için yolu ve ya YENİ TAM içeriği (content; küçük dosyalar ve yeni dosyalar için) ya da bul-değiştir listesi (edits: [{find, replace}]; büyük dosyalar için TERCİH ET, her find dosyada TAM BİR kez geçmeli) ver. Önce read_repo_file ile mevcut içeriği oku; bir dosyayı tamamını görmeden content ile asla yeniden yazma. Hemen uygulanmaz: yetkili kullanıcı panelde değişiklik özetini görüp önce GitHub’da ayrı bir dala yazılmasını, sonra Deploy’u onaylar. Güvenlik/dağıtım dosyaları (.env, bin/, Dockerfile, nginx, middleware, giriş/yetki ve AI kodu) değiştirilemez.',
      input_schema: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string', description: 'Ne değişiyor, neden, etkilenen sayfalar, riskler (Türkçe, sade)' }, files: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' }, edits: { type: 'array', items: { type: 'object', properties: { find: { type: 'string' }, replace: { type: 'string' } }, required: ['find', 'replace'] } }, note: { type: 'string', description: 'Bu dosyada ne değişti (tek cümle)' } }, required: ['path'] } } }, required: ['title', 'description', 'files'] },
    },
    allowed: (c) => c.mode === 'chat' && c.settings.allowCodeProposals && chatCan('ai', 'edit')(c),
    async run(a, c) {
      for (const f of a.files || []) { const e = checkPath(String(f.path || '')); if (e) throw new Error(e); }
      const p = createProposal({ kind: 'source_patch', title: a.title, description: a.description, files: a.files }, c.who);
      return { proposalId: p.id, status: 'pending', note: 'Öneri hazır. Kod Önerileri sekmesinde özeti görülüp GitHub dalına gönderilir ve Deploy ile yayına alınır; hiçbiri kendiliğinden olmaz.' };
    },
  },
];

export function toolsFor(ctx: ToolCtx): ToolDef[] {
  return TOOLS.filter((t) => t.allowed(ctx)).map((t) => t.def);
}

export async function execTool(name: string, args: any, ctx: ToolCtx): Promise<{ ok: boolean; text: string }> {
  const t = TOOLS.find((x) => x.def.name === name);
  if (!t || !t.allowed(ctx)) return { ok: false, text: 'Bu araç bu bağlamda kullanılamaz (yetki yok).' };
  try {
    const out = await t.run(args || {}, ctx);
    return { ok: true, text: JSON.stringify(out).slice(0, 14000) };
  } catch (e: any) {
    return { ok: false, text: `Hata: ${e.message}` };
  }
}

export const currentSettings = getSettings;
