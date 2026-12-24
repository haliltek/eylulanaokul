'use client';

import React, { useEffect, useRef, useState } from 'react';
import { aiApi, TOOL_LABEL } from './shared';

interface ChatMsg { role: 'user' | 'assistant'; text: string; at: string; steps?: { tool: string; ok: boolean; note: string }[] }

const WRITE_TOOLS = new Set(['create_automation', 'delete_automation', 'run_automation', 'propose_site_code', 'propose_source_patch']);

const EXAMPLES = [
  'Her Pazartesi 09:00’da çocuk gelişimiyle ilgili bir blog taslağı hazırlayan otomasyon kur.',
  'Yeni veli formu geldiğinde özetleyip kaydın notuna ekleyen bir otomasyon oluştur.',
  'Sitedeki butonları biraz daha yuvarlak yapmak için kod önerisi hazırla.',
  'Son 10 veli formuna bak ve hangi sınıfa talep fazla söyle.',
];

export const ChatBox: React.FC<{ canEdit: boolean; onChanged: () => void }> = ({ canEdit, onChanged }) => {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => { aiApi('/api/ai/chat').then(setMsgs).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const send = async (t = text) => {
    const message = t.trim();
    if (!message || busy) return;
    setText(''); setErr(''); setBusy(true);
    setMsgs((m) => [...m, { role: 'user', text: message, at: new Date().toISOString() }]);
    try {
      const r = await aiApi('/api/ai/chat', { message });
      setMsgs(r.history);
      if (r.reply.steps?.some((s: any) => WRITE_TOOLS.has(s.tool))) onChanged();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 flex flex-col h-[72vh] min-h-[480px]">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[#E5880B]">smart_toy</span>
          <div><div className="text-sm font-bold text-slate-900">AI Asistan</div><div className="text-[11px] text-slate-400">Otomasyon kurar, içerik hazırlar, kod önerir</div></div>
        </div>
        {msgs.length > 0 && <button className="text-[11px] font-bold text-slate-500 hover:text-red-600" onClick={async () => { await aiApi('/api/ai/chat', { action: 'clear' }); setMsgs([]); }}>Yeni sohbet</button>}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {msgs.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-slate-500">Ne yapmak istediğinizi yazın. Örnekler:</p>
            {EXAMPLES.map((e) => (
              <button key={e} disabled={!canEdit} onClick={() => send(e)} className="block w-full text-left text-xs px-3 py-2 rounded-lg border border-slate-200 text-slate-600 hover:border-[#0E4984] hover:bg-slate-50 disabled:opacity-50">{e}</button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words ${m.role === 'user' ? 'bg-[#0E4984] text-white rounded-br-sm' : 'bg-slate-100 text-slate-800 rounded-bl-sm'}`}>
              {m.text}
              {m.steps && m.steps.length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap gap-1">
                  {m.steps.map((s, k) => (
                    <span key={k} title={s.note} className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${s.ok ? 'bg-white text-slate-600' : 'bg-red-100 text-red-700'}`}>{s.ok ? '✓' : '✗'} {TOOL_LABEL[s.tool] || s.tool}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && <div className="text-xs text-slate-400 animate-pulse">Asistan çalışıyor…</div>}
        {err && <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{err}</div>}
        <div ref={bottom} />
      </div>

      <div className="p-3 border-t border-slate-100">
        <div className="flex gap-2 items-end">
          <textarea
            value={text} rows={2} disabled={!canEdit || busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={canEdit ? 'Mesajınızı yazın… (Enter: gönder, Shift+Enter: yeni satır)' : 'Sohbet için AI Otomasyon düzenleme yetkisi gerekir'}
            className="flex-1 resize-none px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0E4984]/30"
          />
          <button onClick={() => send()} disabled={!canEdit || busy || !text.trim()} className="h-10 px-4 rounded-lg bg-[#E5880B] text-white text-xs font-bold disabled:opacity-40">Gönder</button>
        </div>
      </div>
    </div>
  );
};
