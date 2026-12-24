'use client';

import React, { useState } from 'react';
import { DAYS_FULL, defaultDays, minBreak, mondayOf, money, num, overtime, parseDate, teacherOf, trDate } from '@/lib/staff/core';
import type { DayTimes } from '@/lib/staff/types';
import { btn, btnPrimary, Card, CopyButton, field, Label, Lines, Notice, NumInput, right, Table, td, th, tsv, type TabProps } from './shared';

export const OvertimeTab: React.FC<TabProps> = ({ S, canEdit, update }) => {
  const [pid, setPid] = useState(S.teachers[0]?.id || '');
  const [week, setWeek] = useState(() => mondayOf(new Date()));
  const t = teacherOf(S, pid) || S.teachers[0];
  if (!t) return null;
  const O = overtime(S, t, week);
  const key = `${t.id}|${week}`;
  const setTeacher = (k: 'brut' | 'soz', v: number) => update((x) => { teacherOf(x, t.id)![k] = v; });
  const setDay = (i: number, k: keyof DayTimes, v: string) => update((x) => { (x.mDays[key] ||= defaultDays())[i][k] = v; });
  const save = () => update((x) => {
    x.mlog = x.mlog.filter((r) => !(r.p === t.id && r.w === week));
    x.mlog.push({ p: t.id, name: t.name, w: week, tot: O.tot, fsc: O.fsc, fc: O.fc, ub: O.ub, ucr: O.ucr });
    x.mlog.sort((a, b) => (a.w < b.w ? -1 : 1));
  });
  const who = (r: { p: string; name: string }) => teacherOf(S, r.p)?.name || r.name || '—';
  const day = (w: string) => trDate(parseDate(w)!);
  const head = ['Personel', 'Hafta', 'Çalışma (sa)', '×1,25 (sa)', '×1,5 (sa)', 'Tatil günü', 'Ücret (brüt)'];

  return (
    <div className="space-y-5">
      <Card
        title="Haftalık fazla mesai hesabı"
        hint="Okulun normal düzeni (08:00–17:30, günde 1 saat dinlenme) haftada 42,5 saat eder; fazla mesai yalnız sözleşmedeki sürenin aşıldığı haftalarda doğar."
        actions={<>
          <Label text="Personel"><select className={field} value={t.id} onChange={(e) => setPid(e.target.value)}>{S.teachers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Label>
          <Label text="Hafta (Pazartesi)"><input type="date" className={field} value={week} onChange={(e) => e.target.value && setWeek(mondayOf(parseDate(e.target.value)!))} /></Label>
          <Label text="Brüt aylık ücret ₺"><NumInput disabled={!canEdit} className="w-32" value={t.brut} onCommit={(v) => setTeacher('brut', v)} /></Label>
          <Label text="Sözleşme (sa/hafta)"><NumInput disabled={!canEdit} max={45} className="w-20" value={t.soz} onCommit={(v) => setTeacher('soz', Math.min(45, v))} /></Label>
        </>}
      >
        <div className="grid xl:grid-cols-[3fr_2fr] gap-5">
          <Table head={<tr><th className={th}>Gün</th><th className={th}>Giriş</th><th className={th}>Çıkış</th><th className={th}>Dinlenme (dk)</th><th className={th + right}>Net</th></tr>}>
            {O.rows.map((r, i) => (
              <tr key={i}>
                <td className={td}><div className="font-semibold">{DAYS_FULL[i]}</div><div className="text-[11px] text-slate-500">{trDate(r.date)}{r.hol && ` · ${r.hol}`}</div></td>
                <td className={td}><input type="time" className={field} disabled={!canEdit} value={r.g} aria-label={`${DAYS_FULL[i]} giriş`} onChange={(e) => setDay(i, 'g', e.target.value)} /></td>
                <td className={td}><input type="time" className={field} disabled={!canEdit} value={r.c} aria-label={`${DAYS_FULL[i]} çıkış`} onChange={(e) => setDay(i, 'c', e.target.value)} /></td>
                <td className={td}><input type="number" min={0} max={999} className={`${field} w-20`} disabled={!canEdit} value={r.m} placeholder={String(minBreak(r.gross))} aria-label={`${DAYS_FULL[i]} dinlenme`} onChange={(e) => setDay(i, 'm', e.target.value.replace(/\D/g, '').slice(0, 3))} /></td>
                <td className={td + right}>{num(r.net)} sa</td>
              </tr>
            ))}
          </Table>
          <div className="space-y-3">
            <div>
              <div className="text-xs font-semibold text-slate-500">Bu hafta fazla mesai ücreti (brüt)</div>
              <div className="text-3xl font-black text-[#0E4984] tabular-nums my-1">{t.brut ? money(O.ucr) : 'Ücret girin'}</div>
            </div>
            <Lines rows={[['Toplam net çalışma', `${num(O.tot)} sa`], ['Fazla sürelerle çalışma (×1,25)', `${num(O.fsc)} sa`], ['45 saat üstü (×1,5)', `${num(O.fc)} sa`], ['Resmî tatilde çalışılan gün', `${O.ub} gün`], ['Saat ücreti (brüt ÷ 225)', money(O.saatUcreti)], [`${O.yil} yılı toplam fazla mesai`, `${num(O.yillik, 1)} / 270 sa`]]} />
            {O.long.length > 0 && <Notice>Günlük 11 saat aşılmış: {O.long.join(', ')}.</Notice>}
            {O.yillik > 270 && <Notice>Yıllık 270 saat sınırı aşılıyor.</Notice>}
            {canEdit && <button className={btnPrimary} onClick={save}>Bu haftayı kaydet</button>}
          </div>
        </div>
      </Card>
      <Card title="Kaydedilen haftalar" actions={<CopyButton label="Kayıtları kopyala" text={() => tsv([head, ...S.mlog.map((r) => [who(r), day(r.w), num(r.tot), num(r.fsc), num(r.fc), r.ub, money(r.ucr)])])} />}>
        <Table head={<tr>{head.map((h, i) => <th key={h} className={i > 1 ? th + right : th}>{h}</th>)}<th /></tr>}>
          {S.mlog.map((r) => (
            <tr key={`${r.p}|${r.w}`}>
              <td className={`${td} font-semibold`}>{who(r)}</td><td className={td}>{day(r.w)}</td><td className={td + right}>{num(r.tot)}</td><td className={td + right}>{num(r.fsc)}</td><td className={td + right}>{num(r.fc)}</td><td className={td + right}>{r.ub}</td><td className={td + right}>{money(r.ucr)}</td>
              <td className={td + right}>{canEdit && <button className={btn} onClick={() => confirm(`${who(r)} – ${day(r.w)} haftası silinsin mi?`) && update((x) => { x.mlog = x.mlog.filter((l) => !(l.p === r.p && l.w === r.w)); })}>Sil</button>}</td>
            </tr>
          ))}
          {!S.mlog.length && <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Kayıt yok.</td></tr>}
        </Table>
      </Card>
    </div>
  );
};
