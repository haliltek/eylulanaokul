'use client';

import React, { useMemo, useState } from 'react';
import { dateKey, defaultWeeks, money, num, payroll, workDays } from '@/lib/staff/core';
import type { MonthAdjust, RatePeriod } from '@/lib/staff/types';
import { btn, Card, CopyButton, field, Label, Lines, Notice, NumInput, right, Table, td, th, tsv, type TabProps } from './shared';

const monthName = (ym: string) => new Date(`${ym}-15T12:00:00`).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
const ROLE = { sinif: 'Sınıf', ing: 'İngilizce', brans: 'Branş' };

export const PayTab: React.FC<TabProps> = ({ S, canEdit, update }) => {
  const [ym, setYm] = useState(() => dateKey(new Date()).slice(0, 7));
  const P = useMemo(() => payroll(S, ym), [S, ym]);
  const R = P.R;
  const wd = workDays(S, ym);

  const setRate = (k: keyof Omit<RatePeriod, 'from'>, v: number) => update((x) => { const r = x.rates.find((p) => p.from === R.from); if (r) r[k] = v; });
  const setAdj = (id: string, k: keyof MonthAdjust, v: number) => update((x) => { const m = (x.monthly[ym] ||= { ek: {} }); m.ek[id] = { ...m.ek[id], [k]: v }; });
  const setWeeks = (v?: number) => update((x) => { const m = (x.monthly[ym] ||= { ek: {} }); if (v === undefined) delete m.hafta; else m.hafta = v; });
  const newPeriod = () => confirm(`${monthName(ym)} ayından itibaren geçerli yeni bir ücret dönemi başlatılsın mı? Rakamlar mevcut dönemden kopyalanır; önceki ayların hesabı değişmez.`)
    && update((x) => { x.rates.push({ ...R, from: ym }); x.rates.sort((a, b) => (a.from < b.from ? -1 : 1)); });
  const removePeriod = () => confirm(`${monthName(R.from)} dönemi silinsin mi? Bu aylar bir önceki dönemin rakamlarıyla hesaplanır.`)
    && update((x) => { x.rates = x.rates.filter((p) => p.from !== R.from); });

  const rate = (label: string, k: keyof Omit<RatePeriod, 'from'>, w = 'w-28') => <Label key={k} text={label}><NumInput disabled={!canEdit} className={w} value={R[k]} onCommit={(v) => setRate(k, v)} /></Label>;
  const head = ['Öğretmen', 'Haftalık ders saati', '1 · Maaş (net asgari)', 'Haftalık ek ders', 'İlave saat', 'Girilmeyen saat', '2 · Aylık ek ders', 'Ek ders net', 'İzinli gün', 'Yemek günü', '3 · Yemek kartı', 'Eline geçen', 'İşverene maliyet'];
  const copy = () => tsv([[`Maaş, ek ders ve yemek – ${monthName(ym)}`], head, ...P.rows.map((r) => [r.t.name, num(r.saat), money(r.maas), r.t.muaf ? 'hesaplanmaz' : num(r.haftalikEk), r.il, r.ex, num(r.aylikEk, 1), money(r.ekNet), r.eksik, r.gun, money(r.yemek), money(r.net), money(r.maliyet)]),
    ['Toplam', '', money(P.total.maas), '', '', '', '', money(P.total.ekNet), '', '', money(P.total.yemek), money(P.total.net), money(P.total.maliyet)]]);

  return (
    <div className="space-y-5">
      <Card
        title="Aylık maaş, ek ders ve yemek bedeli"
        hint="Haftada maaş karşılığı saate kadar olan ders için asgari ücret, üstü için ek ders, fiilen çalışılan gün başına yemek kartı bedeli. Rutin bloklar ders sayılmaz; ders dakikası 40’a bölünür."
        actions={<>
          <Label text="Ay"><input type="month" className={field} value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} /></Label>
          <Label text="Hafta sayısı (ek ders)"><NumInput disabled={!canEdit} className="w-20" value={P.hafta} onCommit={setWeeks} /></Label>
          {canEdit && S.monthly[ym]?.hafta !== undefined && <button className={btn} onClick={() => setWeeks()}>Otomatik ({num(defaultWeeks(S, ym), 1)})</button>}
        </>}
      >
        <p className="text-xs text-slate-500">{monthName(ym)} ayında resmî tatiller düşülünce {num(wd)} iş günü var ({num(wd / 5, 1)} hafta). Okulun kapalı olduğu günleri hafta sayısından düşün.</p>
        <div className="grid lg:grid-cols-2 gap-5">
          <div>
            <div className="text-xs font-semibold text-slate-500">Öğretmenlere toplam ödeme (net)</div>
            <div className="text-3xl font-black text-[#0E4984] tabular-nums my-1">{money(P.total.net)}</div>
            <Lines rows={[['1 · Maaş karşılığı (net asgari)', money(P.total.maas)], ['2 · Ek ders (net)', money(P.total.ekNet)], ['3 · Yemek kartı', money(P.total.yemek)], ['İşverene toplam maliyet', money(P.total.maliyet)]]} />
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800">Ücret dönemi: {monthName(R.from)} ve sonrası</h3>
              {canEdit && <div className="flex gap-2">
                {R.from !== ym && <button className={btn} onClick={newPeriod}>Yeni dönem başlat</button>}
                {S.rates.length > 1 && <button className={btn} onClick={removePeriod}>Dönemi sil</button>}
              </div>}
            </div>
            {ym >= '2027-01' && R.from === '2026-07' && <Notice>Bu ay hâlâ Temmuz–Aralık 2026 rakamlarıyla hesaplanıyor. Yeni asgari ücret ve katsayı açıklanınca Ocak 2027 ayını seçip “Yeni dönem başlat” deyin.</Notice>}
            <div className="flex flex-wrap gap-3">
              {rate('Asgari ücret brüt ₺', 'asgB')}{rate('Asgari ücret net ₺', 'asgN')}{rate('İşveren SGK + işsizlik %', 'isv', 'w-24')}
              {rate('Ek ders saat ücreti brüt ₺', 'ucret')}{rate('Memur aylık katsayısı', 'kats')}
              {rate('Gelir vergisi %', 'gv', 'w-24')}{rate('Damga vergisi ‰', 'dv', 'w-24')}{rate('Günlük yemek ₺ (KDV dahil)', 'yemek')}
            </div>
            {canEdit && <button className={btn} onClick={() => setRate('ucret', Math.round(140 * R.kats * 100) / 100)}>MEB ek ders ücretini uygula (140 × katsayı)</button>}
          </div>
        </div>
      </Card>

      <Card title="Öğretmen bazında" hint="İlave, girilmeyen ve izinli gün bilgisi yalnız seçili ay için kaydedilir." actions={<CopyButton text={copy} />}>
        <Table
          head={<tr>{head.map((h, i) => <th key={h} className={i ? `${th} text-right` : th}>{h}</th>)}</tr>}
          foot={<tr><td className={td}>Toplam</td><td /><td className={td + right}>{money(P.total.maas)}</td><td colSpan={4} /><td className={td + right}>{money(P.total.ekNet)}</td><td colSpan={2} /><td className={td + right}>{money(P.total.yemek)}</td><td className={td + right}>{money(P.total.net)}</td><td className={td + right}>{money(P.total.maliyet)}</td></tr>}
        >
          {P.rows.map((r) => {
            const adj = (k: keyof MonthAdjust, v: number, off: boolean, label: string) => <NumInput className="w-16" disabled={!canEdit || off} value={v} aria-label={`${r.t.name} ${label}`} onCommit={(n) => setAdj(r.t.id, k, n)} />;
            return (
              <tr key={r.t.id}>
                <td className={`${td} whitespace-nowrap`}><div className="font-semibold text-slate-800">{r.t.name}</div><div className="text-[11px] text-slate-500">{ROLE[r.t.role]}{r.t.role === 'brans' && r.t.brans ? ` – ${r.t.brans}` : ''}</div></td>
                <td className={td + right}>{num(r.saat)}{r.t.role === 'ing' && <div className="text-[11px] text-slate-500">esas {num(r.esas)}</div>}</td>
                <td className={td + right}>{money(r.maas)}</td>
                <td className={td + right}>{r.t.muaf ? <span className="text-slate-400">hesaplanmaz</span> : num(r.haftalikEk)}</td>
                <td className={td + right}>{adj('il', r.il, r.t.muaf, 'ilave saat')}</td>
                <td className={td + right}>{adj('ex', r.ex, r.t.muaf, 'girilmeyen saat')}</td>
                <td className={td + right}>{num(r.aylikEk, 1)} sa<div className="text-[11px] text-slate-500">{money(r.ekBrut)} brüt</div></td>
                <td className={td + right}>{money(r.ekNet)}</td>
                <td className={td + right}>{adj('eksik', r.eksik, !r.t.yemekKart, 'izinli gün')}</td>
                <td className={td + right}>{r.t.yemekKart ? r.gun : <span className="text-slate-400">verilmiyor</span>}</td>
                <td className={td + right}>{money(r.yemek)}</td>
                <td className={`${td}${right} font-bold`}>{money(r.net)}</td>
                <td className={td + right}>{money(r.maliyet)}</td>
              </tr>
            );
          })}
        </Table>
        <p className="text-[11px] text-slate-500 leading-relaxed">Ek ders neti: brütten işçi SGK %14 ve işsizlik %1 düşülür, kalan matrahtan seçilen dilimde gelir vergisi, brütten damga vergisi alınır. Yıl içinde kümülatif matrah arttıkça dilim yükselir; bordroda mali müşavirin hesabı esastır.</p>
      </Card>
    </div>
  );
};
