'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { can, type PermMap, type ModuleKey } from '@/lib/perms';
import { aiApi, fmtDate, inputCls, STATUS_BADGE, STATUS_LABEL, TOOL_LABEL } from './shared';

interface Auto {
  id: string; name: string; description: string; enabled: boolean; when: string;
  trigger: { type: 'schedule' | 'event' | 'manual'; frequency?: string; everyMinutes?: number; time?: string; weekdays?: number[]; monthDay?: number; event?: string };
  instructions: string; sources: string[]; actions: string[]; createdBy: string; lastRunAt?: string; lastStatus?: string; nextRunAt?: string;
}
interface Run { id: string; automationId: string; automationName: string; trigger: string; startedAt: string; status: string; summary: string; steps: { tool: string; ok: boolean; note: string }[]; tokens: number; by?: string }
interface Meta {
  sources: { key: string; label: string; mod: ModuleKey }[]; actions: { key: string; label: string; mod: ModuleKey; risk: string }[];
  events: { key: string; label: string }[]; allowAutoPublish: boolean;
}

const DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const BLANK = (): Auto => ({
  id: '', name: '', description: '', enabled: true, when: '', trigger: { type: 'schedule', frequency: 'weekly', time: '09:00', weekdays: [1] },
  instructions: '', sources: [], actions: ['blog_write'], createdBy: '',
});

export const AutomationsPanel: React.FC<{ perms: PermMap; refreshKey: number }> = ({ perms, refreshKey }) => {
  const [list, setList] = useState<Auto[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [recent, setRecent] = useState<Run[]>([]);
  const [edit, setEdit] = useState<Auto | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [busy, setBusy] = useState<string>('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const canEdit = can(perms, 'ai', 'edit');

  const load = useCallback(async () => {
    try {
      const d = await aiApi('/api/ai/automations');
      setList(d.automations); setMeta(d.meta); setRecent(d.recentRuns);
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);

  const open = async (a: Auto) => {
    setEdit(JSON.parse(JSON.stringify(a)));
    setRuns(a.id ? await aiApi(`/api/ai/automations?runs=${a.id}`).catch(() => []) : []);
  };

  const act = async (key: string, body: unknown, ok?: string) => {
    setBusy(key); setMsg(null);
    try { const r = await aiApi('/api/ai/automations', body); if (ok) setMsg({ ok: true, text: ok }); await load(); return r; }
    catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(''); }
  };

  const runNow = async (a: Auto) => {
    const r = await act('run' + a.id, { action: 'run', id: a.id });
    if (r) setMsg({ ok: r.status !== 'error', text: `“${a.name}” çalıştı: ${r.summary.slice(0, 220)}` });
    if (edit?.id === a.id) setRuns(await aiApi(`/api/ai/automations?runs=${a.id}`).catch(() => []));
  };

  const save = async () => {
    if (!edit) return;
    const r = await act('save', { action: 'save', automation: edit.id ? edit : { ...edit, id: undefined } }, 'Otomasyon kaydedildi.');
    if (r) setEdit(null);
  };

  const setT = (patch: Partial<Auto['trigger']>) => edit && setEdit({ ...edit, trigger: { ...edit.trigger, ...patch } });
  const toggle = (field: 'sources' | 'actions', k: string) => edit && setEdit({ ...edit, [field]: edit[field].includes(k) ? edit[field].filter((x) => x !== k) : [...edit[field], k] });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">Otomasyonlar ({list.length})</h2>
        {canEdit && <button onClick={() => open(BLANK())} className="px-3 py-1.5 rounded-lg bg-[#E5880B] text-white text-xs font-bold">+ Elle Oluştur</button>}
      </div>
      {msg && <div className={`px-4 py-2.5 rounded-lg text-xs font-semibold border ${msg.ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>{msg.text}</div>}

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {list.length === 0 && <div className="p-8 text-center text-sm text-slate-400">Henüz otomasyon yok. Sağdaki asistana ne istediğinizi yazın ya da “Elle Oluştur”a tıklayın.</div>}
        {list.map((a) => (
          <div key={a.id} onClick={() => open(a)} className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50">
            <button
              title={a.enabled ? 'Devre dışı bırak' : 'Etkinleştir'} disabled={!canEdit}
              onClick={(e) => { e.stopPropagation(); act('t' + a.id, { action: 'toggle', id: a.id, enabled: !a.enabled }); }}
              className={`relative w-9 h-5 rounded-full shrink-0 transition ${a.enabled ? 'bg-emerald-500' : 'bg-slate-300'} disabled:opacity-50`}
            ><span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${a.enabled ? 'left-[18px]' : 'left-0.5'}`} /></button>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm text-slate-900 truncate">{a.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{a.when}{a.enabled && a.nextRunAt ? ` · sıradaki: ${fmtDate(a.nextRunAt)}` : ''}</div>
            </div>
            {a.lastStatus && <span className={`hidden sm:inline text-[10px] font-bold px-2 py-0.5 rounded ${STATUS_BADGE[a.lastStatus]}`}>{STATUS_LABEL[a.lastStatus]} · {fmtDate(a.lastRunAt)}</span>}
            {canEdit && (
              <button disabled={!!busy} onClick={(e) => { e.stopPropagation(); runNow(a); }} className="text-[11px] font-bold px-2.5 py-1 rounded-md border border-slate-300 text-slate-700 hover:bg-white disabled:opacity-40">
                {busy === 'run' + a.id ? 'Çalışıyor…' : 'Çalıştır'}
              </button>
            )}
          </div>
        ))}
      </div>

      {recent.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold text-slate-700">Son çalışmalar</div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {recent.map((r) => (
              <div key={r.id} className="px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs"><span className={`font-bold px-1.5 py-0.5 rounded ${STATUS_BADGE[r.status]}`}>{STATUS_LABEL[r.status]}</span><span className="font-semibold text-slate-800">{r.automationName}</span><span className="text-slate-400">{fmtDate(r.startedAt)}</span></div>
                <div className="text-[11px] text-slate-500 mt-1 line-clamp-2">{r.summary}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ayrıntı / düzenleme penceresi */}
      {edit && meta && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-black/40" onClick={() => setEdit(null)}>
          <div className="bg-white w-full max-w-xl h-full overflow-y-auto p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <h3 className="font-bold text-slate-900">{edit.id ? 'Otomasyon Ayrıntısı' : 'Yeni Otomasyon'}</h3>
              <button className="text-slate-400 hover:text-slate-700 text-xl leading-none" onClick={() => setEdit(null)}>×</button>
            </div>

            <label className="block text-xs font-semibold text-slate-600">Ad<input className={inputCls + ' mt-1'} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
            <label className="block text-xs font-semibold text-slate-600">Kısa açıklama<input className={inputCls + ' mt-1'} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></label>

            <section className="space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">Ne zaman çalışacak?</div>
              <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden">
                {([['schedule', 'Zamanlı'], ['event', 'Olay olunca'], ['manual', 'Yalnız elle']] as const).map(([v, l]) => (
                  <button key={v} onClick={() => setT({ type: v })} className={`px-3 py-1.5 text-[11px] font-bold ${edit.trigger.type === v ? 'bg-[#0E4984] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{l}</button>
                ))}
              </div>
              {edit.trigger.type === 'schedule' && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-slate-600">Sıklık
                    <select className={inputCls + ' mt-1'} value={edit.trigger.frequency} onChange={(e) => setT({ frequency: e.target.value })}>
                      <option value="interval">Her … dakikada bir</option><option value="daily">Her gün</option><option value="weekly">Haftalık</option><option value="monthly">Aylık</option>
                    </select>
                  </label>
                  {edit.trigger.frequency === 'interval'
                    ? <label className="text-xs font-semibold text-slate-600">Dakika (en az 15)<input type="number" min={15} className={inputCls + ' mt-1'} value={edit.trigger.everyMinutes || 60} onChange={(e) => setT({ everyMinutes: Number(e.target.value) })} /></label>
                    : <label className="text-xs font-semibold text-slate-600">Saat (Türkiye)<input type="time" className={inputCls + ' mt-1'} value={edit.trigger.time || '09:00'} onChange={(e) => setT({ time: e.target.value })} /></label>}
                  {edit.trigger.frequency === 'weekly' && (
                    <div className="col-span-2 flex flex-wrap gap-1.5">
                      {DAYS.map((d, i) => { const on = edit.trigger.weekdays?.includes(i); return (
                        <button key={d} onClick={() => setT({ weekdays: on ? edit.trigger.weekdays!.filter((x) => x !== i) : [...(edit.trigger.weekdays || []), i] })} className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${on ? 'bg-[#0E4984] text-white border-[#0E4984]' : 'border-slate-300 text-slate-600'}`}>{d}</button>); })}
                    </div>
                  )}
                  {edit.trigger.frequency === 'monthly' && <label className="text-xs font-semibold text-slate-600">Ayın günü<input type="number" min={1} max={31} className={inputCls + ' mt-1'} value={edit.trigger.monthDay || 1} onChange={(e) => setT({ monthDay: Number(e.target.value) })} /></label>}
                </div>
              )}
              {edit.trigger.type === 'event' && (
                <select className={inputCls} value={edit.trigger.event} onChange={(e) => setT({ event: e.target.value })}>
                  {meta.events.map((ev) => <option key={ev.key} value={ev.key}>{ev.label}</option>)}
                </select>
              )}
            </section>

            <section className="space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">Neye bakacak? (veri kaynakları)</div>
              {meta.sources.map((s) => { const ok = can(perms, s.mod, 'view'); return (
                <label key={s.key} className={`flex items-center gap-2 text-sm ${ok ? 'text-slate-700' : 'text-slate-300'}`}>
                  <input type="checkbox" disabled={!ok || !canEdit} checked={edit.sources.includes(s.key)} onChange={() => toggle('sources', s.key)} /> {s.label}{!ok && <span className="text-[10px]">(yetkiniz yok)</span>}
                </label>); })}
            </section>

            <section className="space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">Neler yapabilir? (izinler)</div>
              {meta.actions.map((a) => { const ok = can(perms, a.mod, 'edit'); return (
                <label key={a.key} className={`flex items-start gap-2 text-sm ${ok ? 'text-slate-700' : 'text-slate-300'}`}>
                  <input className="mt-1" type="checkbox" disabled={!ok || !canEdit} checked={edit.actions.includes(a.key)} onChange={() => toggle('actions', a.key)} />
                  <span>{a.label}<span className="block text-[11px] text-slate-400">{a.risk}{a.key === 'blog_publish' && !meta.allowAutoPublish ? ' · AI Ayarları’nda “doğrudan yayın” kapalı, taslak kalır' : ''}</span></span>
                </label>); })}
              <p className="text-[11px] text-slate-400">Yalnızca işaretlediğiniz kaynaklara bakar ve işaretlediğiniz eylemleri yapar; kod değiştiremez, silme yapamaz.</p>
            </section>

            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Görev tarifi (ne yapacak?)
              <textarea rows={7} className={inputCls + ' mt-1 normal-case font-normal'} value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })}
                placeholder="Örn: Çocuk gelişimiyle ilgili, velilere yönelik 600 kelimelik özgün bir blog yazısı yaz. Önceki başlıkları tekrar etme. Taslak olarak kaydet." />
            </label>

            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={edit.enabled} onChange={(e) => setEdit({ ...edit, enabled: e.target.checked })} /> Etkin</label>

            {edit.id && (
              <section>
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Çalışma geçmişi</div>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {runs.length === 0 && <div className="p-3 text-xs text-slate-400">Henüz çalışmadı.</div>}
                  {runs.map((r) => (
                    <div key={r.id} className="p-3">
                      <div className="flex items-center gap-2 text-[11px]"><span className={`font-bold px-1.5 py-0.5 rounded ${STATUS_BADGE[r.status]}`}>{STATUS_LABEL[r.status]}</span><span className="text-slate-500">{fmtDate(r.startedAt)} · {r.trigger === 'manual' ? `elle${r.by ? ` (${r.by})` : ''}` : r.trigger === 'event' ? 'olay' : 'zamanlı'}</span></div>
                      <div className="text-xs text-slate-700 mt-1 whitespace-pre-wrap">{r.summary}</div>
                      {r.steps.length > 0 && <div className="flex flex-wrap gap-1 mt-1.5">{r.steps.map((s, i) => <span key={i} className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${s.ok ? 'bg-slate-100 text-slate-600' : 'bg-red-100 text-red-700'}`}>{s.ok ? '✓' : '✗'} {TOOL_LABEL[s.tool] || s.tool}</span>)}</div>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {canEdit && (
              <div className="flex flex-wrap justify-between gap-2 pt-2 sticky bottom-0 bg-white py-3 border-t border-slate-100">
                <div className="flex gap-2">
                  {edit.id && <button disabled={!!busy} onClick={() => confirm('Bu otomasyon silinsin mi?') && act('d', { action: 'delete', id: edit.id }, 'Otomasyon silindi.').then(() => setEdit(null))} className="px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-lg">Sil</button>}
                  {edit.id && <button disabled={!!busy} onClick={() => runNow(edit)} className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50">{busy === 'run' + edit.id ? 'Çalışıyor…' : 'Şimdi çalıştır'}</button>}
                </div>
                <button disabled={!!busy} onClick={save} className="px-5 py-2 text-xs font-bold bg-[#0E4984] text-white rounded-lg disabled:opacity-50">Kaydet</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
