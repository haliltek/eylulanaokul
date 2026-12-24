/**
 * AI kod önerileri ve canlı "özel kod" (CSS/JS). Öneriler yalnızca yetkili bir kullanıcı onaylayınca uygulanır;
 * her uygulama öncesi mevcut sürüm geçmişe alınır ve tek tıkla geri dönülebilir.
 *
 * Not: Üretim konteynerinde kaynak (src/) dosyaları bulunmaz; bu yüzden AI'nın doğrudan yazabildiği yer
 * data/custom-code.json içindeki site CSS/JS'idir. Kaynak kod değişiklikleri "geliştirici paketi" olarak saklanır.
 */
import { readJson, writeJson, uid } from './store';

export interface CustomCode { css: string; js: string; version: number; updatedAt?: string; updatedBy?: string }
interface CodeHistory { version: number; css: string; js: string; at: string; by: string; note: string }
interface CodeFile { current: CustomCode; history: CodeHistory[] }

export interface Proposal {
  id: string;
  kind: 'site_code' | 'source_patch';
  title: string;
  description: string;
  css?: string;
  js?: string;
  files?: { path: string; content?: string; edits?: { find: string; replace: string }[]; note?: string }[];
  status: 'pending' | 'applied' | 'rejected' | 'reverted' | 'exported' | 'branch' | 'deploying' | 'deployed' | 'failed' | 'rolledback';
  /** Kaynak kod önerisi: GitHub dalı, özet ve yayın durumu */
  branch?: string;
  branchUrl?: string;
  summary?: { path: string; kind: 'yeni' | 'değişti'; added: number; removed: number; note?: string }[];
  pushedAt?: string;
  deployLog?: string;
  merged?: boolean;
  mergeNote?: string;
  deployedAt?: string;
  createdBy: string;
  createdAt: string;
  decidedBy?: string;
  decidedAt?: string;
  appliedVersion?: number;
}

const CODE = 'custom-code.json';
const PROPS = 'ai-proposals.json';
const MAX = 120_000;

const empty = (): CodeFile => ({ current: { css: '', js: '', version: 0 }, history: [] });
const load = () => readJson<CodeFile>(CODE, empty());

export function getCustomCode(): CustomCode {
  return load().current;
}
export const getCodeHistory = () => load().history.map(({ css: _c, js: _j, ...h }) => h);

/** </script> / </style> ile sayfanın bozulmasını önler */
const safe = (s: string) => s.replace(/<\/(script|style)/gi, '<\\/$1');
export const publicCustomCode = () => {
  const c = getCustomCode();
  return { css: safe(c.css), js: safe(c.js) };
};

export function listProposals(): Proposal[] {
  return readJson<Proposal[]>(PROPS, []);
}
const saveProps = (p: Proposal[]) => writeJson(PROPS, p.slice(0, 200));

export function createProposal(p: Pick<Proposal, 'kind' | 'title' | 'description' | 'css' | 'js' | 'files'>, by: string): Proposal {
  if (!p.title?.trim()) throw new Error('Öneri başlığı zorunludur.');
  if ((p.css || '').length > MAX || (p.js || '').length > MAX) throw new Error('Kod çok büyük (en fazla 120 KB).');
  if (p.kind === 'site_code' && !(p.css || '').trim() && !(p.js || '').trim()) throw new Error('CSS veya JS içeriği boş olamaz.');
  const files = (p.files || []).slice(0, 20).map((f) => ({
    path: String(f.path).replace(/\\/g, '/').slice(0, 200),
    content: typeof f.content === 'string' ? f.content.slice(0, MAX) : undefined,
    edits: Array.isArray(f.edits) ? f.edits.slice(0, 40).map((e) => ({ find: String(e.find).slice(0, 20_000), replace: String(e.replace).slice(0, 20_000) })) : undefined,
    note: f.note?.slice(0, 300),
  }));
  if (files.some((f) => typeof f.content !== 'string' && !f.edits?.length)) throw new Error('Her dosya için “content” (tam içerik) ya da “edits” (bul-değiştir) verilmeli.');
  if (p.kind === 'source_patch' && !files.length) throw new Error('En az bir dosya gerekli.');
  if (files.some((f) => f.path.includes('..') || f.path.startsWith('/'))) throw new Error('Geçersiz dosya yolu.');
  const prop: Proposal = {
    id: uid('prop'), kind: p.kind, title: p.title.trim().slice(0, 160), description: (p.description || '').slice(0, 2000),
    css: p.css, js: p.js, files: p.kind === 'source_patch' ? files : undefined,
    status: 'pending', createdBy: by, createdAt: new Date().toISOString(),
  };
  saveProps([prop, ...listProposals()]);
  return prop;
}

export function getProposal(id: string): Proposal {
  const p = listProposals().find((x) => x.id === id);
  if (!p) throw new Error('Öneri bulunamadı.');
  return p;
}

export function setProposal(id: string, patch: Partial<Proposal>): Proposal {
  const all = listProposals();
  const i = all.findIndex((x) => x.id === id);
  if (i < 0) throw new Error('Öneri bulunamadı.');
  all[i] = { ...all[i], ...patch };
  saveProps(all);
  return all[i];
}

function snapshot(f: CodeFile, by: string, note: string) {
  f.history.unshift({ version: f.current.version, css: f.current.css, js: f.current.js, at: new Date().toISOString(), by, note });
  f.history = f.history.slice(0, 30);
}

export function applyProposal(id: string, by: string): Proposal {
  const p = listProposals().find((x) => x.id === id);
  if (!p) throw new Error('Öneri bulunamadı.');
  if (p.status !== 'pending') throw new Error('Bu öneri artık beklemede değil.');
  if (p.kind === 'source_patch') {
    return setProposal(id, { status: 'exported', decidedBy: by, decidedAt: new Date().toISOString() });
  }
  const f = load();
  snapshot(f, by, `Önce: “${p.title}” uygulandı`);
  f.current = {
    css: p.css !== undefined && p.css !== '' ? p.css : f.current.css,
    js: p.js !== undefined && p.js !== '' ? p.js : f.current.js,
    version: f.current.version + 1, updatedAt: new Date().toISOString(), updatedBy: by,
  };
  writeJson(CODE, f);
  return setProposal(id, { status: 'applied', decidedBy: by, decidedAt: new Date().toISOString(), appliedVersion: f.current.version });
}

export function rejectProposal(id: string, by: string): Proposal {
  const p = listProposals().find((x) => x.id === id);
  if (!p || p.status !== 'pending') throw new Error('Öneri beklemede değil.');
  return setProposal(id, { status: 'rejected', decidedBy: by, decidedAt: new Date().toISOString() });
}

/** Önerinin uygulanmasından önceki sürüme dön */
export function revertProposal(id: string, by: string): Proposal {
  const p = listProposals().find((x) => x.id === id);
  const av = p?.appliedVersion;
  if (!p || p.status !== 'applied' || !av) throw new Error('Bu öneri geri alınamaz.');
  const f = load();
  const prev = f.history.find((h) => h.version === av - 1);
  if (!prev) throw new Error('Önceki sürüm geçmişte bulunamadı.');
  snapshot(f, by, `Önce: “${p.title}” geri alındı`);
  f.current = { css: prev.css, js: prev.js, version: f.current.version + 1, updatedAt: new Date().toISOString(), updatedBy: by };
  writeJson(CODE, f);
  return setProposal(id, { status: 'reverted', decidedBy: by, decidedAt: new Date().toISOString() });
}

/** Tüm özel kodu kaldır (acil durum) */
export function clearCustomCode(by: string): void {
  const f = load();
  snapshot(f, by, 'Önce: tüm özel kod temizlendi');
  f.current = { css: '', js: '', version: f.current.version + 1, updatedAt: new Date().toISOString(), updatedBy: by };
  writeJson(CODE, f);
}
