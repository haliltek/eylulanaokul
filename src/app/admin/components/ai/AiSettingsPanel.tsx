'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { aiApi, inputCls } from './shared';

interface S {
  enabled: boolean; model: string; maxTokens: number; maxToolSteps: number; monthlyTokenLimit: number; extraInstructions: string;
  allowAutoPublish: boolean; allowCodeProposals: boolean; sharePersonalData: boolean; hasKey: boolean; keyHint: string; keyFromEnv: boolean;
}

const Toggle: React.FC<{ on: boolean; set: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }> = ({ on, set, label, hint, disabled }) => (
  <label className="flex items-start gap-3 cursor-pointer">
    <input type="checkbox" className="mt-1" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} />
    <span className="text-sm text-slate-800 font-semibold">{label}{hint && <span className="block text-[11px] font-normal text-slate-500">{hint}</span>}</span>
  </label>
);

export const AiSettingsPanel: React.FC<{ canEdit: boolean }> = ({ canEdit }) => {
  const [s, setS] = useState<S | null>(null);
  const [models, setModels] = useState<{ id: string; label: string }[]>([]);
  const [usage, setUsage] = useState<{ input: number; output: number; calls: number; month: string } | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const d = await aiApi('/api/ai/settings'); setS(d.settings); setModels(d.models); setUsage(d.usage); } catch (e: any) { setMsg({ ok: false, text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const call = async (body: unknown, ok: (r: any) => string) => {
    setBusy(true); setMsg(null);
    try { const r = await aiApi('/api/ai/settings', body); setMsg({ ok: true, text: ok(r) }); setApiKey(''); await load(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  };

  if (!s) return <div className="text-sm text-slate-400">{msg ? msg.text : 'Yükleniyor…'}</div>;
  const set = (p: Partial<S>) => setS({ ...s, ...p });
  const total = (usage?.input || 0) + (usage?.output || 0);

  return (
    <div className="max-w-3xl space-y-5">
      {msg && <div className={`px-4 py-2.5 rounded-lg text-xs font-semibold border ${msg.ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>{msg.text}</div>}

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h3 className="font-bold text-slate-900">Claude API bağlantısı</h3>
        <Toggle on={s.enabled} set={(v) => set({ enabled: v })} label="AI özellikleri açık" hint="Kapalıyken sohbet ve otomasyonlar çalışmaz." disabled={!canEdit} />
        <div>
          <label className="text-xs font-semibold text-slate-600">API anahtarı</label>
          <div className="flex gap-2 mt-1">
            <input type="password" autoComplete="off" disabled={!canEdit} className={inputCls} placeholder={s.hasKey ? `Kayıtlı: ${s.keyHint}${s.keyFromEnv ? ' (sunucu ortamından)' : ''} — değiştirmek için yenisini yapıştırın` : 'sk-ant-…'} value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
            {s.hasKey && !s.keyFromEnv && canEdit && <button disabled={busy} onClick={() => confirm('Kayıtlı anahtar silinsin mi?') && call({ action: 'save', clearKey: true }, () => 'Anahtar silindi.')} className="px-3 text-xs font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50 shrink-0">Sil</button>}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Anahtar sunucuda şifrelenerek saklanır ve bir daha gösterilmez. console.anthropic.com adresinden alabilirsiniz.</p>
        </div>
        <label className="block text-xs font-semibold text-slate-600">Model
          <select className={inputCls + ' mt-1'} disabled={!canEdit} value={s.model} onChange={(e) => set({ model: e.target.value })}>{models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
        </label>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-xs font-semibold text-slate-600">Yanıt uzunluğu (token)<input type="number" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.maxTokens} onChange={(e) => set({ maxTokens: Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-slate-600">En çok araç adımı<input type="number" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.maxToolSteps} onChange={(e) => set({ maxToolSteps: Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-slate-600">Aylık token sınırı (0 = yok)<input type="number" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.monthlyTokenLimit} onChange={(e) => set({ monthlyTokenLimit: Number(e.target.value) })} /></label>
        </div>
        {usage && <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-3 py-2">Bu ay ({usage.month}): {usage.calls} istek · {total.toLocaleString('tr-TR')} token (girdi {usage.input.toLocaleString('tr-TR')} / çıktı {usage.output.toLocaleString('tr-TR')}){s.monthlyTokenLimit ? ` · sınırın %${Math.min(100, Math.round((total / s.monthlyTokenLimit) * 100))}’i` : ''}</div>}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h3 className="font-bold text-slate-900">Davranış ve güvenlik</h3>
        <label className="block text-xs font-semibold text-slate-600">Okulun sesi ve kurallar (tüm sohbet ve otomasyonlara eklenir)
          <textarea rows={5} disabled={!canEdit} className={inputCls + ' mt-1 font-normal'} value={s.extraInstructions} onChange={(e) => set({ extraInstructions: e.target.value })} />
        </label>
        <Toggle on={s.allowAutoPublish} set={(v) => set({ allowAutoPublish: v })} disabled={!canEdit} label="Otomasyonlar blog yazısını doğrudan yayınlayabilsin" hint="Kapalıyken otomasyonlar yalnızca taslak üretir; siz inceleyip yayınlarsınız (önerilen)." />
        <Toggle on={s.allowCodeProposals} set={(v) => set({ allowCodeProposals: v })} disabled={!canEdit} label="Asistan site kodu önerisi hazırlayabilsin" hint="Öneriler asla kendiliğinden uygulanmaz; “Kod Önerileri” sekmesinde onay bekler." />
        <Toggle on={s.sharePersonalData} set={(v) => set({ sharePersonalData: v })} disabled={!canEdit} label="Kişisel verileri AI’ya olduğu gibi gönder" hint="Kapalıyken veli/aday adı soyadı, telefon ve e-posta maskelenir. Açarsanız bu veriler Anthropic’e iletilir; KVKK aydınlatma metninizde yer almalıdır." />
      </section>

      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} onClick={() => call({ action: 'save', ...s, apiKey }, () => 'Ayarlar kaydedildi.')} className="px-5 py-2 text-xs font-bold bg-[#0E4984] text-white rounded-lg disabled:opacity-50">Kaydet</button>
          <button disabled={busy || (!s.hasKey && !apiKey)} onClick={() => call({ action: 'test' }, (r) => `Bağlantı başarılı. Claude yanıtı: “${r.reply}”`)} className="px-5 py-2 text-xs font-bold border border-slate-300 text-slate-700 rounded-lg disabled:opacity-40">Bağlantıyı test et</button>
        </div>
      )}
      <p className="text-[11px] text-slate-400">Test, kayıtlı anahtarı kullanır; yeni anahtarı önce “Kaydet” ile kaydedin.</p>
    </div>
  );
};
