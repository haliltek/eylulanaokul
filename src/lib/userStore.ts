/**
 * Panel kullanıcıları ve roller (Node). Kalıcı dosya: data/users.json (git'e yazılmaz).
 * Şifreler scrypt ile tuzlanıp özetlenir; düz şifre hiçbir yerde saklanmaz.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DEFAULT_ROLES, MODULE_KEYS, allEdit, type PermMap, type RoleDef, type Level } from './perms';
import { envCredentialsMatch, isEnvUser, type Session } from './adminAuth';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'users.json');

export interface PanelUser {
  id: string;
  username: string;
  name: string;
  email?: string;
  passwordHash: string;
  roleId: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

interface UserFile {
  roles: RoleDef[];
  users: PanelUser[];
}

/** Tarayıcıya gönderilebilir kullanıcı görünümü (şifre özeti yok). */
export type PublicUser = Omit<PanelUser, 'passwordHash'> & { source: 'panel' | 'env' };

function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(pw: string, stored: string): boolean {
  const [alg, saltHex, hashHex] = stored.split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

function cleanPerms(p: unknown): PermMap {
  const out: PermMap = {};
  if (p && typeof p === 'object') {
    for (const k of MODULE_KEYS) {
      const v = (p as Record<string, unknown>)[k];
      if (v === 'view' || v === 'edit') out[k] = v as Level;
    }
  }
  return out;
}

function load(): UserFile {
  let f: UserFile = { roles: [], users: [] };
  try {
    if (fs.existsSync(FILE)) f = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
  } catch (e) {
    console.error('[userStore] users.json okunamadı:', e);
  }
  f.roles = Array.isArray(f.roles) ? f.roles : [];
  f.users = Array.isArray(f.users) ? f.users : [];
  // Sistem rolleri her zaman mevcuttur; "owner" her zaman tam yetkilidir.
  for (const d of DEFAULT_ROLES) {
    const existing = f.roles.find((r) => r.id === d.id);
    if (!existing) f.roles.push({ ...d, perms: { ...d.perms } });
    else if (d.id === 'owner') existing.perms = allEdit();
  }
  return f;
}

function save(f: UserFile): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(f, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmp, FILE);
}

const norm = (s: string) => s.trim().toLocaleLowerCase('tr');

function toPublic(u: PanelUser): PublicUser {
  const { passwordHash: _ph, ...rest } = u;
  return { ...rest, source: 'panel' };
}

function sessionFor(user: { username: string; name: string }, role: RoleDef): Session {
  return { username: user.username, name: user.name, roleId: role.id, roleName: role.name, perms: role.id === 'owner' ? allEdit() : role.perms };
}

function ownerRole(f: UserFile): RoleDef {
  return f.roles.find((r) => r.id === 'owner')!;
}

/** Giriş: önce panel kullanıcıları, sonra ortam değişkeni kullanıcıları (Süper Yönetici). */
export function authenticate(username: string, password: string): Session | null {
  const f = load();
  const u = f.users.find((x) => norm(x.username) === norm(username) || (x.email && norm(x.email) === norm(username)));
  if (u) {
    if (!u.active || !verifyPassword(password, u.passwordHash)) return null;
    const role = f.roles.find((r) => r.id === u.roleId);
    if (!role) return null;
    u.lastLoginAt = new Date().toISOString();
    save(f);
    return sessionFor(u, role);
  }
  const envName = envCredentialsMatch(username, password);
  if (envName) return sessionFor({ username: envName, name: envName }, ownerRole(f));
  return null;
}

/** Çerezdeki oturumu kayıtla karşılaştırır: kullanıcı silindi/pasifse veya rol değiştiyse güncel yetkiyi döner. */
export function refreshSession(s: Session): Session | null {
  if (isEnvUser(s.username)) {
    const f = load();
    return sessionFor({ username: s.username, name: s.name }, ownerRole(f));
  }
  const f = load();
  const u = f.users.find((x) => norm(x.username) === norm(s.username));
  if (!u || !u.active) return null;
  const role = f.roles.find((r) => r.id === u.roleId);
  return role ? sessionFor(u, role) : null;
}

export function listUsers(): PublicUser[] {
  const f = load();
  const envs: PublicUser[] = [];
  const seen = new Set(f.users.map((u) => norm(u.username)));
  const names = [process.env.ADMIN_USERNAME || 'eyluladmin'];
  for (const e of (process.env.ADMIN_USERS || '').split(/[;\n]/)) {
    const i = e.indexOf(':');
    if (i > 0) names.push(e.slice(0, i).trim());
  }
  for (const n of names) {
    if (n && !seen.has(norm(n))) {
      seen.add(norm(n));
      envs.push({ id: `env-${norm(n)}`, username: n, name: n, roleId: 'owner', active: true, createdAt: '', source: 'env' });
    }
  }
  return [...envs, ...f.users.map(toPublic)];
}

export function listRoles(): RoleDef[] {
  return load().roles;
}

function validatePassword(pw: string) {
  if (typeof pw !== 'string' || pw.length < 8) throw new Error('Şifre en az 8 karakter olmalıdır.');
}

export function createUser(input: { username: string; name: string; email?: string; password: string; roleId: string }): PublicUser {
  const f = load();
  const username = (input.username || '').trim();
  if (!/^[\p{L}\p{N}._@+-]{3,64}$/u.test(username)) throw new Error('Kullanıcı adı 3-64 karakter olmalı (harf, rakam, . _ @ + -).');
  if (isEnvUser(username) || f.users.some((u) => norm(u.username) === norm(username))) throw new Error('Bu kullanıcı adı zaten kullanılıyor.');
  if (!f.roles.some((r) => r.id === input.roleId)) throw new Error('Geçersiz rol.');
  validatePassword(input.password);
  const user: PanelUser = {
    id: `usr-${crypto.randomBytes(6).toString('hex')}`,
    username,
    name: (input.name || username).trim(),
    email: input.email?.trim() || undefined,
    passwordHash: hashPassword(input.password),
    roleId: input.roleId,
    active: true,
    createdAt: new Date().toISOString(),
  };
  f.users.push(user);
  save(f);
  return toPublic(user);
}

export function updateUser(id: string, input: { name?: string; email?: string; password?: string; roleId?: string; active?: boolean }, actor: string): PublicUser {
  const f = load();
  const u = f.users.find((x) => x.id === id);
  if (!u) throw new Error('Kullanıcı bulunamadı.');
  if (input.roleId !== undefined) {
    if (!f.roles.some((r) => r.id === input.roleId)) throw new Error('Geçersiz rol.');
    u.roleId = input.roleId;
  }
  if (input.active !== undefined) {
    if (!input.active && norm(u.username) === norm(actor)) throw new Error('Kendi hesabınızı pasifleştiremezsiniz.');
    u.active = input.active;
  }
  if (input.name !== undefined) u.name = input.name.trim() || u.username;
  if (input.email !== undefined) u.email = input.email.trim() || undefined;
  if (input.password) {
    validatePassword(input.password);
    u.passwordHash = hashPassword(input.password);
  }
  save(f);
  return toPublic(u);
}

export function deleteUser(id: string, actor: string): void {
  const f = load();
  const u = f.users.find((x) => x.id === id);
  if (!u) throw new Error('Kullanıcı bulunamadı.');
  if (norm(u.username) === norm(actor)) throw new Error('Kendi hesabınızı silemezsiniz.');
  f.users = f.users.filter((x) => x.id !== id);
  save(f);
}

export function saveRole(input: { id?: string; name: string; description?: string; perms: unknown }): RoleDef {
  const f = load();
  const name = (input.name || '').trim();
  if (!name) throw new Error('Rol adı zorunludur.');
  if (input.id) {
    const r = f.roles.find((x) => x.id === input.id);
    if (!r) throw new Error('Rol bulunamadı.');
    if (r.id === 'owner') throw new Error('Süper Yönetici rolü değiştirilemez.');
    r.name = name;
    r.description = input.description?.trim() || '';
    r.perms = cleanPerms(input.perms);
    save(f);
    return r;
  }
  const role: RoleDef = {
    id: `rol-${crypto.randomBytes(4).toString('hex')}`,
    name,
    description: input.description?.trim() || '',
    perms: cleanPerms(input.perms),
  };
  f.roles.push(role);
  save(f);
  return role;
}

export function deleteRole(id: string): void {
  const f = load();
  const r = f.roles.find((x) => x.id === id);
  if (!r) throw new Error('Rol bulunamadı.');
  if (r.system) throw new Error('Sistem rolleri silinemez.');
  if (f.users.some((u) => u.roleId === id)) throw new Error('Bu role atanmış kullanıcılar var. Önce onların rolünü değiştirin.');
  f.roles = f.roles.filter((x) => x.id !== id);
  save(f);
}
