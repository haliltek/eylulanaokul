'use client';

import React, { useState } from 'react';
import { annualLeave, countLeave, dateKey, num, parseDate, returnDate, teacherOf, trDate } from '@/lib/staff/core';
import { LEAVE_KINDS, type LeaveKind } from '@/lib/staff/types';
import { btn, btnPrimary, Card, field, Label, Lines, Notice, right, Table, td, th, type TabProps } from './shared';

/** Yıl yazılırken yarım tarihlerin kaydedilmemesi için alandan çıkınca kaydeder. */
const DateInput: React.FC<{ value: string; disabled?: boolean; onCommit: (v: string) => void }> = ({ value, disabled, onCommit }) => (
  <input key={value} type="date" className={field} disabled={disabled} defaultValue={value} onBlur={(e) => e.target.value !== value && onCommit(e.target.value)} />
);

export const LeaveTab: React.FC<TabProps> = ({ S, canEdit, update }) => {
  const today = dateKey(new Date());
  const [pid, setPid] = useState(S.teachers[0]?.id || '');
  const [on, setOn] = useState(today);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [tur, setTur] = useState<LeaveKind>('Yıllık izin');
  const [from, setFrom] = useState(today);
  const [days, setDays] = useState('14');
  const t = teacherOf(S, pid) || S.teachers[0];
  if (!t) return null;
  const L = annualLeave(S, t, on);
  const end = b || a;
  const valid = !!a && end >= a;
  const ret = returnDate(S, from, Number(days));
  const add = () => { update((x) => { const k = teacherOf(x, t.id)!; k.izin.push({ a, b: end, tur }); k.izin.sort((p, q) => (p.a < q.a ? -1 : 1)); }); setA(''); setB(''); };

  return (
    <div className="space-y-5">
      <Card
        title="Yıllık izin hesabı"
        actions={<>
          <Label text="Personel"><select className={field} value={t.id} onChange={(e) => setPid(e.target.value)}>{S.teachers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Label>
          <Label text="İşe giriş"><DateInput key={`g${t.id}`} disabled={!canEdit} value={t.giris} onCommit={(v) => update((x) => { teacherOf(x, t.id)!.giris = v; })} /></Label>
          <Label text="Doğum tarihi"><DateInput key={`d${t.id}`} disabled={!canEdit} value={t.dog} onCommit={(v) => update((x) => { teacherOf(x, t.id)!.dog = v; })} /></Label>
          <Label text="Hesap tarihi"><input type="date" className={field} value={on} onChange={(e) => setOn(e.target.value || today)} /></Label>
        </>}
      >
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            {L ? <>
              <div><div className="text-xs font-semibold text-slate-500">Kalan yıllık izin (bu hizmet yılı)</div><div className={`text-3xl font-black tabular-nums my-1 ${L.kalan < 0 ? 'text-red-600' : 'text-[#0E4984]'}`}>{num(L.kalan)} gün</div></div>
              <Lines rows={[['Kıdem', `${L.k} yıl`], ['Yıllık hak', `${L.hak} iş günü${L.yasKurali ? ' (yaş kuralı)' : ''}`], ['Bu dönemde kullanılan', `${num(L.kullanilan)} gün`], ['Hizmet yılı', L.start && L.end ? `${trDate(L.start)} – ${trDate(L.end)}` : '—'], ['Sonraki hak ediş', trDate(L.next)]]} />
              {L.k < 1 && <Notice>Bir yıllık çalışma dolmadığı için yıllık izin hakkı henüz doğmadı.</Notice>}
              {L.kalan < 0 && <Notice>Hakkın üzerinde izin kullanılmış.</Notice>}
            </> : <p className="text-sm text-slate-500">Hesap için işe giriş tarihini girin.</p>}
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-800">İzin kaydı ekle</h3>
            <div className="flex flex-wrap items-end gap-3">
              <Label text="Başlangıç"><input type="date" className={field} disabled={!canEdit} value={a} onChange={(e) => setA(e.target.value)} /></Label>
              <Label text="Bitiş"><input type="date" className={field} disabled={!canEdit} min={a} value={b} onChange={(e) => setB(e.target.value)} /></Label>
              <Label text="Tür"><select className={field} disabled={!canEdit} value={tur} onChange={(e) => setTur(e.target.value as LeaveKind)}>{LEAVE_KINDS.map((k) => <option key={k}>{k}</option>)}</select></Label>
              <button className={btnPrimary} disabled={!canEdit || !valid} onClick={add}>Ekle</button>
            </div>
            {a && !valid && <Notice>Bitiş tarihi başlangıçtan önce olamaz.</Notice>}
            {valid && <p className="text-xs text-slate-600">Seçilen aralık: {num(countLeave(S, a, end))} iş günü.</p>}
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" disabled={!canEdit} checked={S.cmt} onChange={(e) => { const v = e.target.checked; update((x) => { x.cmt = v; }); }} /> Cumartesi iş günü sayılsın (tüm personel)</label>
          </div>
        </div>
        <Table head={<tr><th className={th}>Tür</th><th className={th}>Başlangıç</th><th className={th}>Bitiş</th><th className={th + right}>İş günü</th><th /></tr>}>
          {t.izin.map((r, i) => (
            <tr key={i}><td className={`${td} font-semibold`}>{r.tur}</td><td className={td}>{trDate(parseDate(r.a)!)}</td><td className={td}>{trDate(parseDate(r.b)!)}</td><td className={td + right}>{num(countLeave(S, r.a, r.b))}</td>
              <td className={td + right}>{canEdit && <button className={btn} onClick={() => confirm('Bu izin kaydı silinsin mi?') && update((x) => { teacherOf(x, t.id)!.izin.splice(i, 1); })}>Sil</button>}</td></tr>
          ))}
          {!t.izin.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-400">İzin kaydı yok.</td></tr>}
        </Table>
      </Card>
      <Card title="İşbaşı tarihi bulucu">
        <div className="flex flex-wrap items-end gap-3">
          <Label text="İzin başlangıcı"><input type="date" className={field} value={from} onChange={(e) => setFrom(e.target.value)} /></Label>
          <Label text="İş günü"><input type="number" min={1} max={365} className={`${field} w-20`} value={days} onChange={(e) => setDays(e.target.value)} /></Label>
          {ret && <p className="text-sm font-semibold text-slate-800 py-1.5">Son izin günü {trDate(ret.last)} · işbaşı {ret.back.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>}
        </div>
      </Card>
    </div>
  );
};
