'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { aiApi, fmtDate } from './shared';

interface Prop {
  id: string; kind: 'site_code' | 'source_patch'; title: string; description: string; css?: string; js?: string;
  files?: { path: string; content?: string; edits?: { find: string; replace: string }[]; note?: string }[]; status: string; createdBy: string; createdAt: string; decidedBy?: string; decidedAt?: string;
  branch?: string; branchUrl?: string; summary?: { path: string; kind: string; added: number; removed: number; note?: string }[]; deployLog?: string; merged?: boolean; mergeNote?: string; deployedAt?: string;
}
interface Current { css: string; js: string; version: number; updatedAt?: string; updatedBy?: string }

const STATUS: Record<string, [string, string]> = {
  pending: ['Onay bekliyor', 'bg-amber-100 text-amber-800'], applied: ['Yayında', 'bg-emerald-100 text-emerald-700'],
  rejected: ['Reddedildi', 'bg-slate-200 text-slate-600'], reverted: ['Geri alındı', 'bg-slate-200 text-slate-600'], exported: ['Geliştiriciye aktarıldı', 'bg-sky-100 text-sky-700'],
  branch: ['GitHub dalında (yayın bekliyor)', 'bg-indigo-100 text-indigo-700'], deploying: ['Yayına alınıyor…', 'bg-amber-100 text-amber-800'],
  deployed: ['Yayında', 'bg-emerald-100 text-emerald-700'], failed: ['Yayın başarısız', 'bg-red-100 text-red-700'], rolledback: ['Sunucuda geri alındı', 'bg-slate-200 text-slate-600'],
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
  const [ghReady, setGhReady] = useState(false);

  const load = useCallback(async () => {
    try { const d = await aiApi('/api/ai/code'); setProps(d.proposals); setCur(d.current); setGhReady(!!d.githubReady); } catch (e: any) { setMsg({ ok: false, text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);

  // Yayın sürerken (site yeniden başlarken bağlantı kısa süre kopabilir) sonucu bekle
  const deployingId = props.find((x) => x.status === 'deploying')?.id;
  useEffect(() => {
    if (!deployingId) return;
    const t = setInterval(async () => {
      try { const r = await aiApi('/api/ai/code', { action: 'poll', id: deployingId }); setProps((cur0) => cur0.map((x) => (x.id === deployingId ? r.proposal : x))); if (r.proposal.status !== 'deploying') setMsg(r.proposal.status === 'deployed' ? { ok: true, text: 'Yayın tamamlandı.' } : { ok: false, text: 'Yayın başarısız oldu; site önceki sürümde kaldı. Ayrıntı için kaydı açın.' }); } catch { /* site yeniden başlıyor olabilir */ }
    }, 6000);
    return () => clearInterval(t);
  }, [deployingId]);

  const act = async (action: string, id: string | undefined, ok: string) => {
    setBusy(true); setMsg(null);
    try { await aiApi('/api/ai/code', { action, id }); setMsg({ ok: true, text: ok }); await load(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  };

  const download = (p: Prop) => {
    const blob = new Blob([JSON.stringify({ title: p.title, description: p.description, branch: p.branch, files: p.files }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gelistirici-paketi-${p.id}.json`; a.click();
  };

  return (
    <div className="space-y-5">
      <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-xs text-sky-900 leading-relaxed">
        <b>Nasıl çalışır?</b> AI sohbetten istediğiniz kod değişikliğini <b>öneri</b> olarak hazırlar; siz inceleyip onaylayana kadar siteye <b>uygulanmaz</b>.
        Onaylanan CSS/JS bütün ziyaretçi sayfalarına eklenir, her onayda önceki sürüm saklanır ve <b>Geri al</b> ile eski hâline dönülür.
        Kaynak kod (React/Next.js) değişiklikleri için: öneri önce <b>GitHub’da ayrı bir dala</b> yazılır (ana dal ve canlı site değişmez), değişiklik özetini görürsünüz, sonra <b>Deploy</b>’a siz basarsınız. Derleme veya sağlık kontrolü başarısız olursa site otomatik olarak önceki sürümde kalır; yayından sonra da <b>Geri al</b> vardır.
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
                {p.kind === 'source_patch' && p.summary && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 space-y-1">
                    <div className="text-[11px] font-bold text-indigo-900">Değişiklik özeti — {p.summary.length} dosya{p.branch ? ` · dal: ${p.branch}` : ''}</div>
                    {p.summary.map((f) => <div key={f.path} className="text-xs text-slate-700"><span className="font-mono">{f.path}</span> <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200">{f.kind}</span> <span className="text-emerald-700">+{f.added}</span> <span className="text-red-600">−{f.removed}</span>{f.note ? ` — ${f.note}` : ''}</div>)}
                    {p.branchUrl && <a href={p.branchUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[11px] font-bold text-[#0E4984] underline">GitHub’da farkı görüntüle</a>}
                  </div>
                )}
                {p.kind === 'source_patch' && p.files?.map((f) => (
                  <div key={f.path}><div className="text-[11px] font-bold text-slate-600 mb-1">{f.path}{f.note ? ` — ${f.note}` : ''}</div>
                    {typeof f.content === 'string' ? <Code label="Yeni içerik" code={f.content} /> : f.edits?.map((e, i) => <div key={i} className="grid md:grid-cols-2 gap-2 mb-2"><Code label="Eski" code={e.find} /><Code label="Yeni" code={e.replace} /></div>)}</div>
                ))}
                {p.deployLog && ['deploying', 'deployed', 'failed', 'rolledback'].includes(p.status) && <details className="text-xs" open={p.status === 'failed'}><summary className="cursor-pointer font-semibold text-slate-600">Yayın kaydı</summary><pre className="text-[11px] bg-slate-900 text-slate-100 rounded-lg p-3 overflow-x-auto max-h-64 mt-1">{p.deployLog}</pre></details>}
                {p.mergeNote && <div className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-3 py-2">{p.mergeNote}</div>}
                <div className="flex flex-wrap gap-2 pt-1">
                  {canApprove && p.kind === 'source_patch' && ['pending', 'exported', 'failed', 'rolledback'].includes(p.status) && (ghReady
                    ? <button disabled={busy} onClick={() => act('push', p.id, 'GitHub’da ayrı bir dala yazıldı; özeti inceleyin.')} className="px-4 py-1.5 text-xs font-bold bg-[#0E4984] text-white rounded-lg">GitHub dalına gönder</button>
                    : <span className="text-[11px] text-amber-700 self-center">GitHub bağlı değil — AI Ayarları › Kod geliştirme</span>)}
                  {canApprove && p.status === 'branch' && <button disabled={busy} onClick={() => confirm('Bu değişiklik sunucuya derlenip YAYINA alınacak; site birkaç dakika yeniden başlatılacak. Devam edilsin mi?') && act('deploy', p.id, 'Yayın başlatıldı. Derleme birkaç dakika sürebilir, sayfa bu sırada kısa süre yanıt vermeyebilir.')} className="px-4 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg">Deploy (yayına al)</button>}
                  {canApprove && p.status === 'failed' && p.branch && <button disabled={busy} onClick={() => act('deploy', p.id, 'Yayın yeniden başlatıldı.')} className="px-4 py-1.5 text-xs font-bold border border-slate-300 text-slate-700 rounded-lg">Yeniden dene</button>}
                  {canApprove && p.status === 'deployed' && p.kind === 'source_patch' && <button disabled={busy} onClick={() => confirm('Sunucu bir önceki sürüme döndürülsün mü? (Site yeniden başlar)') && act('rollback', p.id, 'Geri alma başlatıldı.')} className="px-4 py-1.5 text-xs font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50">Sunucuda geri al</button>}
                  {p.kind === 'source_patch' && <button onClick={() => download(p)} className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg text-slate-700">Paketi indir</button>}
                  {canApprove && p.status === 'pending' && <>
                    <button disabled={busy} onClick={() => act('apply', p.id, p.kind === 'site_code' ? 'Onaylandı ve yayına alındı.' : 'Geliştirici paketi olarak işaretlendi.')} className="px-4 py-1.5 text-xs font-bold bg-[#0E4984] text-white rounded-lg">{p.kind === 'site_code' ? 'Onayla ve yayınla' : 'Elle yayınlayacağım'}</button>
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
