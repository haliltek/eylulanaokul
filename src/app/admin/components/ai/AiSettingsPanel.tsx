'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { aiApi, inputCls } from './shared';

interface S {
  enabled: boolean; model: string; maxTokens: number; maxToolSteps: number; monthlyTokenLimit: number; extraInstructions: string;
  allowAutoPublish: boolean; allowCodeProposals: boolean; sharePersonalData: boolean; hasKey: boolean; keyHint: string; keyFromEnv: boolean;
  keyStatus: 'ok' | 'none' | 'undecryptable'; githubRepo?: string; githubBranch?: string; hasGithubToken: boolean; githubTokenHint: string; hasAdminKey: boolean; adminKeyHint: string; creditUsd?: number; creditSince?: string;
}
interface Billing { available: boolean; reason?: string; monthUsd?: number; sinceUsd?: number; creditUsd?: number; creditSince?: string; remainingUsd?: number }
const usd = (n?: number) => (n === undefined ? '—' : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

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
  const [adminKey, setAdminKey] = useState('');
  const [ghToken, setGhToken] = useState('');
  const [live, setLive] = useState<{ live: boolean; error?: string }>({ live: false });
  const [billing, setBilling] = useState<Billing | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const d = await aiApi('/api/ai/settings'); setS(d.settings); setModels(d.models); setUsage(d.usage); setLive({ live: !!d.modelsLive, error: d.modelsError }); } catch (e: any) { setMsg({ ok: false, text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const loadBilling = useCallback(async () => {
    try { setBilling(await aiApi('/api/ai/settings', { action: 'billing' })); } catch (e: any) { setBilling({ available: false, reason: e.message }); }
  }, []);
  useEffect(() => { if (s?.hasAdminKey) loadBilling(); }, [s?.hasAdminKey, loadBilling]);
  const refreshModels = async () => {
    setBusy(true); setMsg(null);
    try { const d = await aiApi('/api/ai/settings', { action: 'models' }); setModels(d.models); setLive({ live: !!d.modelsLive, error: d.modelsError }); setMsg({ ok: !!d.modelsLive, text: d.modelsLive ? `${d.models.length} model listelendi.` : `Canlı liste alınamadı${d.modelsError ? `: ${d.modelsError}` : ' (anahtar gerekli)'}.` }); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  };

  const call = async (body: unknown, ok: (r: any) => string) => {
    setBusy(true); setMsg(null);
    try { const r = await aiApi('/api/ai/settings', body); setMsg({ ok: true, text: ok(r) }); setApiKey(''); setAdminKey(''); setGhToken(''); await load(); }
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
          <p className={`text-[11px] mt-1 font-semibold ${s.keyStatus === 'ok' ? 'text-emerald-600' : 'text-red-600'}`}>{s.keyStatus === 'ok' ? `Kayıtlı anahtar var (${s.keyHint}).` : s.keyStatus === 'undecryptable' ? 'Kayıtlı anahtar çözülemedi; yeniden girip kaydedin.' : apiKey ? 'Anahtarı yazdınız ama henüz kaydedilmedi; “Kaydet”e basın.' : 'Henüz anahtar kaydedilmedi.'}</p>
          <p className="text-[11px] text-slate-400 mt-1">Anahtar sunucuda şifrelenerek saklanır ve bir daha gösterilmez. console.anthropic.com adresinden alabilirsiniz.</p>
        </div>
        <label className="block text-xs font-semibold text-slate-600">Model
          <span className="font-normal text-slate-500"> — {live.live ? `Anthropic’ten canlı liste (${models.length} model)` : 'yedek liste; anahtar kaydedilince tüm modeller canlı gelir'}</span>
          <select className={inputCls + ' mt-1'} disabled={!canEdit} value={s.model} onChange={(e) => set({ model: e.target.value })}>{models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
          <button type="button" disabled={busy} onClick={refreshModels} className="mt-1.5 text-[11px] font-bold text-[#0E4984] underline disabled:opacity-50">Modelleri yenile</button>
          {live.error && <span className="ml-2 text-[11px] font-normal text-red-600">{live.error}</span>}
        </label>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-xs font-semibold text-slate-600">Yanıt uzunluğu (token)<input type="number" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.maxTokens} onChange={(e) => set({ maxTokens: Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-slate-600">En çok araç adımı<input type="number" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.maxToolSteps} onChange={(e) => set({ maxToolSteps: Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-slate-600">Aylık token sınırı (0 = yok)<input type="number" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.monthlyTokenLimit} onChange={(e) => set({ monthlyTokenLimit: Number(e.target.value) })} /></label>
        </div>
        {usage && <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-3 py-2">Bu ay ({usage.month}): {usage.calls} istek · {total.toLocaleString('tr-TR')} token (girdi {usage.input.toLocaleString('tr-TR')} / çıktı {usage.output.toLocaleString('tr-TR')}){s.monthlyTokenLimit ? ` · sınırın %${Math.min(100, Math.round((total / s.monthlyTokenLimit) * 100))}’i` : ''}</div>}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-bold text-slate-900">Kod geliştirme (GitHub) ve yayın</h3>
        <p className="text-[11px] text-slate-500">Asistan kaynak kod değişikliklerini bu depoda <b>ayrı bir dala</b> yazar; ana dala ve canlı siteye dokunmaz. Değişiklik özetini inceleyip Kod Önerileri sekmesinden <b>Deploy</b>’a siz basarsınız. Sunucunun çektiği depo ile burada yazılan depo aynı olmalıdır.</p>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-xs font-semibold text-slate-600 sm:col-span-2">GitHub deposu (sahip/depo)<input type="text" disabled={!canEdit} className={inputCls + ' mt-1'} placeholder="haliltek/eylulanaokul" value={s.githubRepo ?? ''} onChange={(e) => set({ githubRepo: e.target.value })} /></label>
          <label className="text-xs font-semibold text-slate-600">Ana dal<input type="text" disabled={!canEdit} className={inputCls + ' mt-1'} placeholder="main" value={s.githubBranch ?? ''} onChange={(e) => set({ githubBranch: e.target.value })} /></label>
        </div>
        <div className="flex gap-2">
          <input type="password" autoComplete="off" disabled={!canEdit} className={inputCls} placeholder={s.hasGithubToken ? `Kayıtlı: ${s.githubTokenHint} — değiştirmek için yenisini yapıştırın` : 'GitHub erişim anahtarı (github_pat_…)'} value={ghToken} onChange={(e) => setGhToken(e.target.value)} />
          {s.hasGithubToken && canEdit && <button disabled={busy} onClick={() => confirm('GitHub anahtarı silinsin mi?') && call({ action: 'save', clearGithubToken: true }, () => 'GitHub anahtarı silindi.')} className="px-3 text-xs font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50 shrink-0">Sil</button>}
        </div>
        <p className="text-[11px] text-slate-400">GitHub → Settings → Developer settings → Fine-grained tokens: yalnızca bu depo seçilmeli; izinler <b>Contents: Read and write</b> ve Metadata: Read. Anahtar sunucuda şifrelenerek saklanır.</p>
        {canEdit && s.githubRepo && s.hasGithubToken && <button type="button" disabled={busy} onClick={() => call({ action: 'github_test' }, (r) => r.message)} className="text-[11px] font-bold text-[#0E4984] underline">GitHub bağlantısını test et (önce Kaydet)</button>}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-bold text-slate-900">Harcama ve kalan kredi</h3>
        <p className="text-[11px] text-slate-500">Anthropic, kalan kredi bakiyesini API üzerinden vermez. Harcama, Console’dan alacağınız <b>Admin API anahtarıyla</b> (Settings → Admin keys, <code>sk-ant-admin…</code>) okunur. Kalan krediyi görmek için Console’a yüklediğiniz toplam tutarı ve yükleme tarihini girin; kalan = yüklenen − o tarihten beri harcama.</p>
        <div className="flex gap-2">
          <input type="password" autoComplete="off" disabled={!canEdit} className={inputCls} placeholder={s.hasAdminKey ? `Kayıtlı: ${s.adminKeyHint} — değiştirmek için yenisini yapıştırın` : 'sk-ant-admin…'} value={adminKey} onChange={(e) => setAdminKey(e.target.value)} />
          {s.hasAdminKey && canEdit && <button disabled={busy} onClick={() => confirm('Admin anahtarı silinsin mi?') && call({ action: 'save', clearAdminKey: true }, () => 'Admin anahtarı silindi.')} className="px-3 text-xs font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50 shrink-0">Sil</button>}
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-slate-600">Yüklenen toplam kredi (USD)<input type="number" min={0} step="0.01" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.creditUsd ?? ''} onChange={(e) => set({ creditUsd: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-slate-600">Kredinin yüklendiği tarih<input type="date" disabled={!canEdit} className={inputCls + ' mt-1'} value={s.creditSince ?? ''} onChange={(e) => set({ creditSince: e.target.value })} /></label>
        </div>
        {billing && (billing.available ? (
          <div className="grid sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-slate-50 px-3 py-2"><div className="text-slate-500">Bu ay harcama</div><div className="text-base font-bold text-slate-900">{usd(billing.monthUsd)}</div></div>
            <div className="rounded-lg bg-slate-50 px-3 py-2"><div className="text-slate-500">Yüklemeden beri harcama</div><div className="text-base font-bold text-slate-900">{usd(billing.sinceUsd)}</div></div>
            <div className="rounded-lg bg-emerald-50 px-3 py-2"><div className="text-emerald-700">Kalan kredi</div><div className="text-base font-bold text-emerald-800">{billing.remainingUsd === undefined ? 'Kredi tutarını girin' : usd(billing.remainingUsd)}</div></div>
          </div>
        ) : <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-3 py-2">{billing.reason}</div>)}
        {s.hasAdminKey && <button type="button" disabled={busy} onClick={loadBilling} className="text-[11px] font-bold text-[#0E4984] underline">Harcamayı yenile</button>}
        <p className="text-[11px] text-slate-400">Admin API yalnızca bir Console organizasyonunda ve organizasyon yöneticisi tarafından oluşturulabilir. Harcama verisi birkaç dakika gecikmeli olabilir. Kesin bakiye için console.anthropic.com → Billing.</p>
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
          <button disabled={busy} onClick={() => call({ action: 'save', ...s, apiKey, adminKey, githubToken: ghToken }, () => 'Ayarlar kaydedildi.')} className="px-5 py-2 text-xs font-bold bg-[#0E4984] text-white rounded-lg disabled:opacity-50">Kaydet</button>
          <button disabled={busy || (!s.hasKey && !apiKey)} onClick={() => call({ action: 'test', apiKey }, (r) => `Bağlantı başarılı. Claude yanıtı: “${r.reply}”`)} className="px-5 py-2 text-xs font-bold border border-slate-300 text-slate-700 rounded-lg disabled:opacity-40">Bağlantıyı test et</button>
        </div>
      )}
      <p className="text-[11px] text-slate-400">Test, kutuya yazdığınız anahtarı (yoksa kayıtlı olanı) kullanır; kalıcı olması için yine de “Kaydet”e basın.</p>
    </div>
  );
};
