/**
 * Yönetim paneli oturum doğrulaması (Edge + Node uyumlu, Web Crypto).
 * ADMIN_PASSWORD tanımlı değilse koruma kapalıdır (geriye dönük uyumluluk).
 *
 * Oturum çerezi imzalı bir yüktür: kullanıcı, rol ve yetki özeti içerir (12 saat geçerli).
 * Kullanıcı/rol yönetimi için bkz. lib/userStore.ts (Node). Ortam değişkeni kullanıcıları
 * (ADMIN_USERNAME/ADMIN_PASSWORD ve ADMIN_USERS) her zaman "Süper Yönetici" olarak giriş yapar.
 */
import { allEdit, packPerms, unpackPerms, type PermMap } from './perms';

export const ADMIN_COOKIE = 'admin_session';
const MAX_AGE_MS = 1000 * 60 * 60 * 12; // 12 saat

export interface SessionPayload {
  /** Kullanıcı adı */
  u: string;
  /** Görünen ad */
  n: string;
  /** Rol kimliği ve adı */
  r: string;
  rn: string;
  /** Sıkıştırılmış yetkiler ("cms:e,blog:v") */
  p: string;
  /** Oluşturulma zamanı (ms) */
  t: number;
}

export interface Session {
  username: string;
  name: string;
  roleId: string;
  roleName: string;
  perms: PermMap;
}

export function authEnabled(): boolean {
  return !!process.env.ADMIN_PASSWORD;
}

function secret(): string {
  return process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || '';
}

function toB64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function hmac(message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function sessionToPayload(s: Session): SessionPayload {
  return { u: s.username, n: s.name, r: s.roleId, rn: s.roleName, p: packPerms(s.perms), t: Date.now() };
}

export async function createSessionToken(s: Session): Promise<string> {
  const body = toB64Url(JSON.stringify(sessionToPayload(s)));
  return `${body}.${await hmac(body)}`;
}

/** Çerezi doğrular; geçersiz/süresi dolmuşsa null döner. */
export async function parseSession(token?: string | null): Promise<Session | null> {
  if (!token || !secret()) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = await hmac(body);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const p = JSON.parse(fromB64Url(body)) as SessionPayload;
    const age = Date.now() - Number(p.t);
    if (!p.u || !Number.isFinite(age) || age < 0 || age > MAX_AGE_MS) return null;
    // Süper Yönetici, sonradan eklenen modüllere yeniden giriş yapmadan da erişir
    return { username: p.u, name: p.n || p.u, roleId: p.r, roleName: p.rn, perms: p.r === 'owner' ? allEdit() : unpackPerms(p.p) };
  } catch {
    return null;
  }
}

export async function verifySessionToken(token?: string | null): Promise<boolean> {
  return (await parseSession(token)) !== null;
}

/** Bir Request'in çerezinden oturumu okur (yetki kapalıysa tam yetkili sanal oturum döner). */
export async function sessionFromRequest(request: Request): Promise<Session | null> {
  if (!authEnabled()) return null;
  const cookie = request.headers.get('cookie') || '';
  const raw = cookie.split(/;\s*/).find((c) => c.startsWith(`${ADMIN_COOKIE}=`))?.slice(ADMIN_COOKIE.length + 1);
  return parseSession(raw ? decodeURIComponent(raw) : null);
}

export function safeEqual(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Ortam değişkeninde tanımlı kullanıcılar: ana yönetici + ADMIN_USERS listesi. */
export function envUsers(): { user: string; pass: string }[] {
  const list = [{ user: process.env.ADMIN_USERNAME || 'eyluladmin', pass: process.env.ADMIN_PASSWORD || '' }];
  for (const entry of (process.env.ADMIN_USERS || '').split(/[;\n]/)) {
    const i = entry.indexOf(':');
    if (i <= 0) continue;
    const user = entry.slice(0, i).trim();
    const pass = entry.slice(i + 1).trim();
    if (user && pass) list.push({ user, pass });
  }
  return list;
}

/** Ortam değişkeni kullanıcısı için kullanıcı adını (kayıtlı yazımıyla) döndürür; eşleşme yoksa null. */
export function envCredentialsMatch(username: string, password: string): string | null {
  const name = username.trim().toLocaleLowerCase('tr');
  let found: string | null = null;
  for (const u of envUsers()) {
    const userOk = safeEqual(u.user.toLocaleLowerCase('tr'), name);
    const passOk = safeEqual(u.pass, password);
    if (userOk && passOk) found = u.user;
  }
  return found;
}

export function isEnvUser(username: string): boolean {
  const name = username.trim().toLocaleLowerCase('tr');
  return envUsers().some((u) => u.user.toLocaleLowerCase('tr') === name);
}
