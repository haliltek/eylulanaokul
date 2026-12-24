/**
 * AI modülünün kalıcı depoları (data/*.json, atomik yazım). Git'e yazılmaz.
 * API anahtarı AES-256-GCM ile şifrelenerek saklanır (anahtar: ADMIN_SECRET/ADMIN_PASSWORD).
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');

export function readJson<T>(file: string, fallback: T): T {
  try {
    const p = path.join(DATA_DIR, file);
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
  } catch (e) {
    console.error(`[ai/store] ${file} okunamadı:`, e);
  }
  return fallback;
}

export function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const p = path.join(DATA_DIR, file);
  const tmp = `${p}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmp, p);
}

export const uid = (prefix: string) => `${prefix}-${crypto.randomBytes(5).toString('hex')}`;

// ---------------------------------------------------------------- AYARLAR
export const MODELS = [
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (önerilen: hızlı ve dengeli)' },
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (en güçlü, daha pahalı)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (en hızlı, ekonomik)' },
];

export interface AiSettings {
  enabled: boolean;
  apiKeyEnc?: string;
  /** Maliyet raporu için (isteğe bağlı) Admin API anahtarı, sk-ant-admin… */
  adminKeyEnc?: string;
  /** Kullanıcının Console'a yüklediği toplam kredi (USD) ve bu kredinin yüklendiği tarih (kalan hesabı için) */
  creditUsd?: number;
  creditSince?: string;
  /** Kod geliştirme: GitHub deposu (sahip/ad), ana dal ve erişim anahtarı (şifreli) */
  githubRepo?: string;
  githubBranch?: string;
  githubTokenEnc?: string;
  model: string;
  maxTokens: number;
  /** Bir istekte AI'nın art arda kullanabileceği en fazla araç adımı */
  maxToolSteps: number;
  /** Aylık toplam token sınırı (0 = sınırsız) */
  monthlyTokenLimit: number;
  /** Sitenin sesi / kurallar: tüm sohbet ve otomasyonlara eklenir */
  extraInstructions: string;
  /** Otomasyonların blog yazısını doğrudan yayınlamasına izin ver (kapalıysa hep taslak) */
  allowAutoPublish: boolean;
  /** Sohbet asistanı kod önerisi hazırlayabilsin */
  allowCodeProposals: boolean;
  /** Veli adı/telefon/e-posta gibi kişisel verileri AI'ya olduğu gibi gönder (kapalıysa maskelenir) */
  sharePersonalData: boolean;
  updatedAt?: string;
}

export const DEFAULT_SETTINGS: AiSettings = {
  enabled: true,
  model: 'claude-sonnet-5-5',
  maxTokens: 4096,
  maxToolSteps: 8,
  monthlyTokenLimit: 0,
  extraInstructions:
    'Eylül Çocuk Akademisi, Kars’ta bir anaokuludur. Metinler sıcak, güvenilir, velilere saygılı ve Türkçe yazım kurallarına uygun olmalı. Çocukların tam kimliğini veya fotoğrafını paylaşma. Tıbbi/hukuki kesin iddialardan kaçın.',
  allowAutoPublish: false,
  allowCodeProposals: true,
  sharePersonalData: false,
};

function encKey(): Buffer {
  const secret = process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || 'eylul-dev-secret';
  return crypto.scryptSync(secret, 'eylul-ai-settings-v1', 32);
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), ct.toString('base64')].join(':');
}

export function decryptSecret(enc?: string): string {
  if (!enc) return '';
  try {
    const [v, iv, tag, ct] = enc.split(':');
    if (v !== 'v1') return '';
    const d = crypto.createDecipheriv('aes-256-gcm', encKey(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(ct, 'base64')), d.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function getSettings(): AiSettings {
  return { ...DEFAULT_SETTINGS, ...readJson<Partial<AiSettings>>('ai-settings.json', {}) };
}

export function getApiKey(): string {
  return decryptSecret(getSettings().apiKeyEnc) || process.env.ANTHROPIC_API_KEY || '';
}

export function getGithubToken(): string {
  return decryptSecret(getSettings().githubTokenEnc) || process.env.GITHUB_TOKEN || '';
}

export function getAdminKey(): string {
  return decryptSecret(getSettings().adminKeyEnc) || process.env.ANTHROPIC_ADMIN_KEY || '';
}

/** Anahtar durumu: kayıtlı ama çözülemiyorsa (ADMIN_SECRET/ADMIN_PASSWORD değişmiş) ayrıca bildirilir. */
export function keyStatus(): 'ok' | 'none' | 'undecryptable' {
  const s = getSettings();
  if (getApiKey()) return 'ok';
  return s.apiKeyEnc ? 'undecryptable' : 'none';
}

/** Tarayıcıya giden görünüm: anahtar asla düz gönderilmez. */
export function publicSettings() {
  const s = getSettings();
  const key = getApiKey();
  const { apiKeyEnc: _e, adminKeyEnc: _a, githubTokenEnc: _g, ...rest } = s;
  const gt = getGithubToken();
  const ak = getAdminKey();
  return { ...rest, keyStatus: keyStatus(), hasGithubToken: !!gt, githubTokenHint: gt ? `${gt.slice(0, 6)}…${gt.slice(-4)}` : '', hasAdminKey: !!ak, adminKeyHint: ak ? `${ak.slice(0, 11)}…${ak.slice(-4)}` : '', hasKey: !!key, keyHint: key ? `${key.slice(0, 7)}…${key.slice(-4)}` : '', keyFromEnv: !s.apiKeyEnc && !!process.env.ANTHROPIC_API_KEY };
}

export function saveSettings(input: Partial<AiSettings> & { apiKey?: string; clearKey?: boolean; adminKey?: string; clearAdminKey?: boolean; githubToken?: string; clearGithubToken?: boolean }): void {
  const cur = getSettings();
  const next: AiSettings = { ...cur };
  if (typeof input.enabled === 'boolean') next.enabled = input.enabled;
  if (typeof input.model === 'string' && /^claude-[a-z0-9._-]{3,80}$/i.test(input.model)) next.model = input.model;
  if (Number.isFinite(input.maxTokens)) next.maxTokens = Math.min(16000, Math.max(512, Number(input.maxTokens)));
  if (Number.isFinite(input.maxToolSteps)) next.maxToolSteps = Math.min(20, Math.max(1, Number(input.maxToolSteps)));
  if (Number.isFinite(input.monthlyTokenLimit)) next.monthlyTokenLimit = Math.max(0, Number(input.monthlyTokenLimit));
  if (typeof input.extraInstructions === 'string') next.extraInstructions = input.extraInstructions.slice(0, 4000);
  if (typeof input.allowAutoPublish === 'boolean') next.allowAutoPublish = input.allowAutoPublish;
  if (typeof input.allowCodeProposals === 'boolean') next.allowCodeProposals = input.allowCodeProposals;
  if (typeof input.sharePersonalData === 'boolean') next.sharePersonalData = input.sharePersonalData;
  if (input.creditUsd !== undefined && input.creditUsd !== null) next.creditUsd = Number.isFinite(Number(input.creditUsd)) ? Math.max(0, Number(input.creditUsd)) : undefined;
  if (typeof input.creditSince === 'string') next.creditSince = /^\d{4}-\d{2}-\d{2}$/.test(input.creditSince) ? input.creditSince : undefined;
  if (typeof input.githubRepo === 'string') {
    const r = input.githubRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    if (r && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(r)) throw new Error('GitHub deposu “sahip/depo” biçiminde olmalı (örn. haliltek/eylulanaokul).');
    next.githubRepo = r || undefined;
  }
  if (typeof input.githubBranch === 'string') {
    const b = input.githubBranch.trim();
    if (b && !/^[A-Za-z0-9._\/-]{1,80}$/.test(b)) throw new Error('Ana dal adı geçersiz.');
    next.githubBranch = b || undefined;
  }
  if (input.clearGithubToken) next.githubTokenEnc = undefined;
  if (input.githubToken && input.githubToken.trim()) {
    const k = input.githubToken.trim();
    if (!/^(ghp_|github_pat_|gho_|ghs_)[A-Za-z0-9_]{20,}$/.test(k)) throw new Error('GitHub anahtarı geçersiz biçimde (github_pat_… ya da ghp_… ile başlamalı).');
    next.githubTokenEnc = encryptSecret(k);
  }
  if (input.clearAdminKey) next.adminKeyEnc = undefined;
  if (input.adminKey && input.adminKey.trim()) {
    const k = input.adminKey.trim();
    if (!/^sk-ant-admin[A-Za-z0-9_\-]{10,}$/.test(k)) throw new Error('Geçersiz Admin API anahtarı (sk-ant-admin… ile başlamalı; Console > Settings > Admin keys).');
    next.adminKeyEnc = encryptSecret(k);
  }
  if (input.clearKey) next.apiKeyEnc = undefined;
  if (input.apiKey && input.apiKey.trim()) {
    const k = input.apiKey.trim();
    if (!/^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(k) || /^sk-ant-admin/.test(k)) throw new Error('Geçersiz API anahtarı biçimi (sk-ant-… ile başlamalı; Admin anahtarı buraya girilmez).');
    next.apiKeyEnc = encryptSecret(k);
  }
  next.updatedAt = new Date().toISOString();
  writeJson('ai-settings.json', next);
}

// ---------------------------------------------------------------- KULLANIM
interface Usage { month: string; input: number; output: number; calls: number }
const monthKey = () => new Date().toISOString().slice(0, 7);

export function getUsage(): Usage {
  const u = readJson<Usage>('ai-usage.json', { month: monthKey(), input: 0, output: 0, calls: 0 });
  return u.month === monthKey() ? u : { month: monthKey(), input: 0, output: 0, calls: 0 };
}

export function addUsage(input: number, output: number): void {
  const u = getUsage();
  u.input += input; u.output += output; u.calls += 1;
  writeJson('ai-usage.json', u);
}

export function assertWithinBudget(): void {
  const lim = getSettings().monthlyTokenLimit;
  if (!lim) return;
  const u = getUsage();
  if (u.input + u.output >= lim) throw new Error('Aylık AI token sınırına ulaşıldı. AI Ayarları’ndan sınırı yükseltebilirsiniz.');
}
