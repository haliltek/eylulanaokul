'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { Level, PermMap, RoleDef } from '@/lib/perms';

interface UserRow {
  id: string; username: string; name: string; email?: string; roleId: string; active: boolean;
  createdAt: string; lastLoginAt?: string; source: 'panel' | 'env';
}
interface ModuleDef { key: string; label: string; hint: string }

const LEVELS: { v: Level; label: string; cls: string }[] = [
  { v: 'none', label: 'Yok', cls: 'bg-slate-100 text-slate-600' },
  { v: 'view', label: 'Görüntüle', cls: 'bg-sky-100 text-sky-700' },
  { v: 'edit', label: 'Düzenle', cls: 'bg-emerald-100 text-emerald-700' },
];

async function api(body?: unknown) {
  const res = await fetch('/api/users', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const json = await res.json().catch(() => ({ success: false, error: 'Sunucu yanıtı okunamadı' }));
  if (!json.success) throw new Error(json.error || 'İşlem başarısız');
  return json.data;
}

const fmt = (d?: string) => (d ? new Date(d).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export const UsersRolesPanel: React.FC<{ me: string; canEdit: boolean }> = ({ me, canEdit }) => {
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [modules, setModules] = useState<ModuleDef[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [userForm, setUserForm] = useState<{ id?: string; username: string; name: string; email: string; password: string; roleId: string; active: boolean } | null>(null);
  const [roleForm, setRoleForm] = useState<{ id?: string; name: string; description: string; perms: PermMap; system?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api();
      setUsers(d.users); setRoles(d.roles); setModules(d.modules);
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (body: unknown, okText: string, after?: () => void) => {
    setBusy(true); setMsg(null);
    try { await api(body); setMsg({ ok: true, text: okText }); after?.(); await load(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  };

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name || id;
  const input = 'w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0E4984]/30 focus:border-[#0E4984]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1">
          {(['users', 'roles'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-4 py-1.5 rounded-md text-xs font-bold transition ${tab === t ? 'bg-[#0E4984] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {t === 'users' ? `Kullanıcılar (${users.length})` : `Roller (${roles.length})`}
            </button>
          ))}
        </div>
        {canEdit && (
          <button
            onClick={() => tab === 'users'
              ? setUserForm({ username: '', name: '', email: '', password: '', roleId: 'editor', active: true })
              : setRoleForm({ name: '', description: '', perms: { cms: 'view', blog: 'view' } })}
            className="px-4 py-2 rounded-lg bg-[#E5880B] text-white text-xs font-bold hover:opacity-90"
          >
            {tab === 'users' ? '+ Yeni Kullanıcı' : '+ Yeni Rol'}
          </button>
        )}
      </div>

      {msg && <div className={`px-4 py-2.5 rounded-lg text-xs font-semibold border ${msg.ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>{msg.text}</div>}

      {tab === 'users' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <tr><th className="text-left px-4 py-3">Kullanıcı</th><th className="text-left px-4 py-3">Rol</th><th className="text-left px-4 py-3">Durum</th><th className="text-left px-4 py-3">Son giriş</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{u.name}{u.username === me && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">siz</span>}</div>
                    <div className="text-xs text-slate-500">{u.username}{u.email ? ` · ${u.email}` : ''}</div>
                  </td>
                  <td className="px-4 py-3"><span className="text-xs font-bold px-2 py-1 rounded-md bg-[#0E4984]/10 text-[#0E4984]">{roleName(u.roleId)}</span></td>
                  <td className="px-4 py-3">
                    {u.source === 'env'
                      ? <span className="text-xs text-slate-500">Sunucu hesabı (.env)</span>
                      : <span className={`text-xs font-bold px-2 py-1 rounded-md ${u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{u.active ? 'Aktif' : 'Pasif'}</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{u.source === 'env' ? '—' : fmt(u.lastLoginAt)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {canEdit && u.source === 'panel' && (
                      <>
                        <button className="text-xs font-bold text-[#0E4984] hover:underline mr-3" onClick={() => setUserForm({ id: u.id, username: u.username, name: u.name, email: u.email || '', password: '', roleId: u.roleId, active: u.active })}>Düzenle</button>
                        {u.username !== me && <button className="text-xs font-bold text-red-600 hover:underline" onClick={() => confirm(`“${u.name}” silinsin mi?`) && run({ action: 'delete_user', id: u.id }, 'Kullanıcı silindi.')}>Sil</button>}
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-sm">Yükleniyor…</td></tr>}
            </tbody>
          </table>
          <p className="px-4 py-3 text-[11px] text-slate-400 border-t border-slate-100">
            Sunucu hesapları (.env) her zaman Süper Yönetici’dir ve panelden değiştirilemez; acil durum erişimi için saklanır. Şifreler özetlenerek saklanır, görüntülenemez.
          </p>
        </div>
      )}

      {tab === 'roles' && (
        <div className="grid md:grid-cols-2 gap-4">
          {roles.map((r) => {
            const count = users.filter((u) => u.roleId === r.id).length;
            return (
              <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">{r.name}{r.system && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">hazır rol</span>}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{r.description || '—'} · {count} kullanıcı</div>
                  </div>
                  {canEdit && r.id !== 'owner' && (
                    <div className="flex gap-3 shrink-0">
                      <button className="text-xs font-bold text-[#0E4984] hover:underline" onClick={() => setRoleForm({ id: r.id, name: r.name, description: r.description, perms: { ...r.perms }, system: r.system })}>Yetkiler</button>
                      {!r.system && <button className="text-xs font-bold text-red-600 hover:underline" onClick={() => confirm(`“${r.name}” rolü silinsin mi?`) && run({ action: 'delete_role', id: r.id }, 'Rol silindi.')}>Sil</button>}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {modules.filter((m) => r.id === 'owner' || (r.perms[m.key as keyof PermMap] && r.perms[m.key as keyof PermMap] !== 'none')).map((m) => {
                    const lv = r.id === 'owner' ? 'edit' : (r.perms[m.key as keyof PermMap] as Level);
                    return <span key={m.key} className={`text-[11px] font-semibold px-2 py-1 rounded-md ${LEVELS.find((l) => l.v === lv)?.cls}`}>{m.label} · {lv === 'edit' ? 'Düzenle' : 'Görüntüle'}</span>;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Kullanıcı formu */}
      {userForm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50" onClick={() => setUserForm(null)}>
          <div className="bg-white rounded-xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-slate-900">{userForm.id ? 'Kullanıcıyı Düzenle' : 'Yeni Kullanıcı'}</h3>
            <label className="block text-xs font-semibold text-slate-600">Ad Soyad<input className={input + ' mt-1'} value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} /></label>
            <label className="block text-xs font-semibold text-slate-600">Kullanıcı adı<input className={input + ' mt-1'} disabled={!!userForm.id} value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} /></label>
            <label className="block text-xs font-semibold text-slate-600">E-posta (isteğe bağlı)<input className={input + ' mt-1'} type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} /></label>
            <label className="block text-xs font-semibold text-slate-600">{userForm.id ? 'Yeni şifre (değiştirmek için doldurun)' : 'Şifre (en az 8 karakter)'}<input className={input + ' mt-1'} type="password" autoComplete="new-password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} /></label>
            <label className="block text-xs font-semibold text-slate-600">Rol
              <select className={input + ' mt-1'} value={userForm.roleId} onChange={(e) => setUserForm({ ...userForm, roleId: e.target.value })}>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
            {userForm.id && (
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={userForm.active} onChange={(e) => setUserForm({ ...userForm, active: e.target.checked })} /> Hesap aktif</label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg" onClick={() => setUserForm(null)}>Vazgeç</button>
              <button disabled={busy} className="px-4 py-2 text-xs font-bold bg-[#0E4984] text-white rounded-lg disabled:opacity-50"
                onClick={() => run(userForm.id ? { action: 'update_user', ...userForm } : { action: 'create_user', ...userForm }, 'Kullanıcı kaydedildi.', () => setUserForm(null))}>Kaydet</button>
            </div>
          </div>
        </div>
      )}

      {/* Rol / yetki matrisi */}
      {roleForm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50" onClick={() => setRoleForm(null)}>
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-slate-900">{roleForm.id ? 'Rol Yetkileri' : 'Yeni Rol'}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-600">Rol adı<input className={input + ' mt-1'} value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} /></label>
              <label className="block text-xs font-semibold text-slate-600">Açıklama<input className={input + ' mt-1'} value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} /></label>
            </div>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
              {modules.map((m) => {
                const cur = (roleForm.perms[m.key as keyof PermMap] || 'none') as Level;
                return (
                  <div key={m.key} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0"><div className="text-sm font-semibold text-slate-800">{m.label}</div><div className="text-[11px] text-slate-400 truncate">{m.hint}</div></div>
                    <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden shrink-0">
                      {LEVELS.map((l) => (
                        <button key={l.v} onClick={() => setRoleForm({ ...roleForm, perms: { ...roleForm.perms, [m.key]: l.v } })}
                          className={`px-3 py-1.5 text-[11px] font-bold transition ${cur === l.v ? 'bg-[#0E4984] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{l.label}</button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">“Görüntüle” yalnızca okuma; “Düzenle” kaydetme/silme dahil tam yetkidir. Yetki değişikliği, kullanıcı yeniden giriş yaptığında (en geç 12 saat içinde) geçerli olur; kullanıcıyı pasifleştirmek ise Kullanıcılar, AI ve ilgili ekranlardaki yeni isteklerde hemen etkilidir.</p>
            <div className="flex justify-end gap-2">
              <button className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg" onClick={() => setRoleForm(null)}>Vazgeç</button>
              <button disabled={busy} className="px-4 py-2 text-xs font-bold bg-[#0E4984] text-white rounded-lg disabled:opacity-50"
                onClick={() => run({ action: 'save_role', ...roleForm }, 'Rol kaydedildi.', () => setRoleForm(null))}>Kaydet</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
