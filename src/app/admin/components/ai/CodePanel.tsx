'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { aiApi, fmtDate } from './shared';

interface Prop {
  id: string; kind: 'site_code' | 'source_patch'; title: string; description: string; css?: string; js?: string;
  files?: { path: string; content: string; note?: string }[]; status: string; createdBy: string; createdAt: string; decidedBy?: string; decidedAt?: string;
}
interface Current { css: string; js: string; version: number; updatedAt?: string; updatedBy?: string }

const STATUS: Record<string, [string, string]> = {
  pending: ['Onay bekliyor', 'bg-amber-100 text-amber-800'], applied: ['Yayında', 'bg-emerald-100 text-emerald-700'],
  rejected: ['Reddedildi', 'bg-slate-200 text-slate-600'], reverted: ['Geri alındı', 'bg-slate-200 text-slate-600'], exported: ['Geliştiriciye aktarıldı', 'bg-sky-100 text-sky-700'],
};

const Code: React.FC<{ label: string; code?: string }> = ({ label, code }) => code ? (
  <div><div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{label}</div>
    <pre className="text-[11px] leading-relaxed bg-slate-900 text-slate-100 rounded-lg p-3 overflow-x-auto max-h-64">{code}</pre></div>
) : null;

export const CodePanel: React.FC<{ canApprove: boolean; refreshKey: number }> = ({ canApprove, refreshKey }) => {
  const [props, setProps] = useState<Prop[]>([]);
  const [cur, setCur] = useState<Current | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { const d = await aiApi('/api/ai/code'); setProps(d.proposals); setCur(d.current); } catch (e: any) { setMsg({ ok: false, text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);

  const act = async (action: string, id: string | undefined, ok: string) => {
    setBusy(true); setMsg(null);
    try { await aiApi('/api/ai/code', { action, id }); setMsg({ ok: true, text: ok }); await load(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  };

  const download = (p: Prop) => {
    const blob = new Blob([JSON.stringify({ title: p.title, description: p.description, files: p.files }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gelistirici-paketi-${p.id}.json`; a.click();
  };

  return (
    <div className="space-y-5">
      <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-xs text-sky-900 leading-relaxed">
        <b>Nasıl çalışır?</b> AI sohbetten istediğiniz kod değişikliğini <b>öneri</b> olarak hazırlar; siz inceleyip onaylayana kadar siteye <b>uygulanmaz</b>.
        Onaylanan CSS/JS bütün ziyaretçi sayfalarına eklenir, her onayda önceki sürüm saklanır ve <b>Geri al</b> ile eski hâline dönülür.
        Kaynak kod (React/Next.js) değişiklikleri güvenlik için sunucuda otomatik uygulanmaz; “geliştirici paketi” olarak indirilip yazılımcı tarafından yayınlanır.
      </div>
      {msg && <div className={`px-4 py-2.5 rounded-lg text-xs font-semibold border ${msg.ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>{msg.text}</div>}

      {cur && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div><div className="text-sm font-bold text-slate-900">Canlı özel kod: sürüm {cur.version}</div>
            <div className="text-[11px] text-slate-500">{cur.css || cur.js ? `CSS ${cur.css.length} · JS ${cur.js.length} karakter · ${fmtDate(cur.updatedAt)} · ${cur.updatedBy || ''}` : 'Şu an yayında özel kod yok.'}</div></div>
          {canApprove && (cur.css || cur.js) && <button disabled={busy} onClick={() => confirm('Yayındaki TÜM özel kod kaldırılsın mı?') && act('clear', undefined, 'Özel kod kaldırıldı.')} className="px-3 py-1.5 text-xs font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50">Tümünü kaldır (acil)</button>}
        </div>
      )}

      <div className="space-y-3">
        {props.length === 0 && <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-400">Henüz kod önerisi yok. Asistana “sitede şunu yapalım” diyerek isteyebilirsiniz.</div>}
        {props.map((p) => (
          <div key={p.id} className="bg-white rounded-xl border border-slate-200">
            <button className="w-full text-left p-4 flex items-start justify-between gap-3" onClick={() => setOpen(open === p.id ? null : p.id)}>
              <div className="min-w-0">
                <div className="font-semibold text-sm text-slate-900">{p.title}</div>
                <div className="text-[11px] text-slate-500">{p.kind === 'site_code' ? 'Site CSS/JS' : 'Geliştirici paketi'} · {p.createdBy} · {fmtDate(p.createdAt)}</div>
              </div>
              <span className={`shrink-0 text-[10px] font-bold px-2 py-1 rounded ${STATUS[p.status]?.[1]}`}>{STATUS[p.status]?.[0] || p.status}</span>
            </button>
            {open === p.id && (
              <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3">
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{p.description}</p>
                {p.kind === 'site_code' && (
                  <>
                    <Code label="Önerilen CSS" code={p.css} /><Code label="Önerilen JavaScript" code={p.js} />
                    {(cur?.css || cur?.js) && p.status === 'pending' && <details className="text-xs text-slate-500"><summary className="cursor-pointer font-semibold">Şu an yayındaki kod (karşılaştırma)</summary><Code label="Mevcut CSS" code={cur?.css} /><Code label="Mevcut JS" code={cur?.js} /></details>}
                  </>
                )}
                {p.kind === 'source_patch' && p.files?.map((f) => <div key={f.path}><div className="text-[11px] font-bold text-slate-600 mb-1">{f.path}{f.note ? ` — ${f.note}` : ''}</div><Code label="Yeni içerik" code={f.content} /></div>)}
                <div className="flex flex-wrap gap-2 pt-1">
                  {p.kind === 'source_patch' && <button onClick={() => download(p)} className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg text-slate-700">Paketi indir</button>}
                  {canApprove && p.status === 'pending' && <>
                    <button disabled={busy} onClick={() => act('apply', p.id, p.kind === 'site_code' ? 'Onaylandı ve yayına alındı.' : 'Geliştirici paketi olarak işaretlendi.')} className="px-4 py-1.5 text-xs font-bold bg-[#0E4984] text-white rounded-lg">{p.kind === 'site_code' ? 'Onayla ve yayınla' : 'Geliştiriciye aktarıldı say'}</button>
                    <button disabled={busy} onClick={() => act('reject', p.id, 'Öneri reddedildi.')} className="px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg">Reddet</button></>}
                  {canApprove && p.status === 'applied' && <button disabled={busy} onClick={() => confirm('Bu değişiklik geri alınsın mı?') && act('revert', p.id, 'Değişiklik geri alındı.')} className="px-4 py-1.5 text-xs font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50">Geri al</button>}
                </div>
                {p.decidedBy && <div className="text-[11px] text-slate-400">Karar: {p.decidedBy} · {fmtDate(p.decidedAt)}</div>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
