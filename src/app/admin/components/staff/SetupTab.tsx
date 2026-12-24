'use client';

import React from 'react';
import { DAYS } from '@/lib/staff/core';
import type { StaffData, Teacher } from '@/lib/staff/types';
import { btn, Card, field, NumInput, Table, td, TextInput, th, type TabProps } from './shared';

const newId = (p: string) => p + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);

/** Öğretmeni siler ve programdaki atamalarını kaldırır; kayıtlı mesai haftaları adıyla kalır. */
function removeTeacher(x: StaffData, id: string) {
  x.teachers = x.teachers.filter((t) => t.id !== id);
  for (const c of x.classes) { c.sinif = c.sinif.filter((t) => t !== id); if (c.ing === id) c.ing = ''; }
  for (const a of x.acts) { if (a.owner === id) a.owner = 'SINIF'; for (const k in a.by) if (a.by[k] === id) delete a.by[k]; }
  for (const k in x.ovr) if (x.ovr[k] === id) delete x.ovr[k];
  delete x.rest[id];
}
function removeActivity(x: StaffData, id: string) {
  x.acts = x.acts.filter((a) => a.id !== id);
  for (const c in x.prog) x.prog[c] = x.prog[c].map((day) => day.map((v) => (v === id ? null : v)));
}

export const SetupTab: React.FC<TabProps & { onReset: () => void }> = ({ S, canEdit, update, onReset }) => {
  const off = !canEdit;
  const setT = <K extends keyof Teacher>(i: number, k: K, v: Teacher[K]) => update((x) => { x.teachers[i][k] = v; });
  const check = (i: number, k: 'atolye' | 'muaf' | 'yemekKart', label: string) => (
    <td className={`${td} text-center`}><input type="checkbox" disabled={off} checked={S.teachers[i][k]} aria-label={`${S.teachers[i].name} ${label}`} onChange={(e) => setT(i, k, e.target.checked)} /></td>
  );
  const teacherOptions = S.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>);
  const ownerOptions = <><option value="SINIF">Sınıf öğretmeni</option><option value="ING">İngilizce öğretmeni</option><option value="BRANS3">Atölye öğretmenleri</option>{teacherOptions}</>;
  const heads = (h: string[]) => <tr>{h.map((x, i) => <th key={i} className={th}>{x}</th>)}</tr>;

  return (
    <div className="space-y-5">
      <Card title="Öğretmenler" hint="“Atölye” işaretli öğretmenler Branş atölyesine birlikte girer." actions={canEdit && <button className={btn} onClick={() => update((x) => { x.teachers.push({ id: newId('t'), name: 'Yeni öğretmen', role: 'sinif', muaf: false, brans: '', atolye: false, kars: 20, ingSaat: 15, brut: 0, soz: 45, giris: '', dog: '', izin: [], yemekKart: true, gun: [1, 1, 1, 1, 1] }); })}>+ Öğretmen ekle</button>}>
        <Table head={heads(['Ad soyad', 'Görev', 'Branş', 'Maaş karşılığı (sa)', 'İngilizce esas (sa)', 'Atölye', 'Ek ders hesaplanmaz', 'Yemek kartı', 'Okula geldiği günler', ''])}>
          {S.teachers.map((t, i) => (
            <tr key={t.id}>
              <td className={td}><TextInput className="w-44" disabled={off} value={t.name} aria-label="Ad soyad" onCommit={(v) => setT(i, 'name', v.trim() || t.name)} /></td>
              <td className={td}><select className={field} disabled={off} value={t.role} aria-label={`${t.name} görev`} onChange={(e) => setT(i, 'role', e.target.value as Teacher['role'])}><option value="sinif">Sınıf öğretmeni</option><option value="ing">İngilizce öğretmeni</option><option value="brans">Branş öğretmeni</option></select></td>
              <td className={td}><TextInput className="w-32" disabled={off || t.role !== 'brans'} value={t.brans} aria-label={`${t.name} branş`} onCommit={(v) => setT(i, 'brans', v)} /></td>
              <td className={td}><NumInput className="w-20" disabled={off} value={t.kars} aria-label={`${t.name} maaş karşılığı`} onCommit={(v) => setT(i, 'kars', v)} /></td>
              <td className={td}><NumInput className="w-20" disabled={off || t.role !== 'ing'} value={t.ingSaat} aria-label={`${t.name} İngilizce esas saat`} onCommit={(v) => setT(i, 'ingSaat', v)} /></td>
              {check(i, 'atolye', 'atölye')}{check(i, 'muaf', 'ek ders hesaplanmaz')}{check(i, 'yemekKart', 'yemek kartı')}
              <td className={`${td} whitespace-nowrap`}>{DAYS.map((d, j) => <label key={d} className="mr-2 text-xs"><input type="checkbox" className="mr-1" disabled={off} checked={!!t.gun[j]} onChange={(e) => { const v = e.target.checked ? 1 : 0; update((x) => { x.teachers[i].gun[j] = v; }); }} />{d}</label>)}</td>
              <td className={td}>{canEdit && S.teachers.length > 1 && <button className={btn} onClick={() => confirm(`${t.name} silinsin mi? Programdaki atamaları, ücret ve izin kayıtları kaldırılır.`) && update((x) => removeTeacher(x, t.id))}>Sil</button>}</td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="Sınıflar">
        <Table head={heads(['Sınıf', 'Sınıf öğretmeni 1', 'Sınıf öğretmeni 2', 'İngilizce öğretmeni', 'Çıkış'])}>
          {S.classes.map((c, i) => (
            <tr key={c.id}>
              <td className={td}><TextInput className="w-32" disabled={off} value={c.name} aria-label="Sınıf adı" onCommit={(v) => update((x) => { x.classes[i].name = v.trim() || c.name; })} /></td>
              {[0, 1].map((n) => <td key={n} className={td}><select className={field} disabled={off} value={c.sinif[n] || ''} aria-label={`${c.name} sınıf öğretmeni ${n + 1}`} onChange={(e) => { const v = e.target.value; update((x) => { const s = [...x.classes[i].sinif]; s[n] = v; x.classes[i].sinif = [...new Set(s.filter(Boolean))]; }); }}><option value="">—</option>{teacherOptions}</select></td>)}
              <td className={td}><select className={field} disabled={off} value={c.ing} aria-label={`${c.name} İngilizce öğretmeni`} onChange={(e) => { const v = e.target.value; update((x) => { x.classes[i].ing = v; }); }}><option value="">—</option>{teacherOptions}</select></td>
              <td className={td}><select className={field} disabled={off} value={c.end} aria-label={`${c.name} çıkış`} onChange={(e) => { const v = Number(e.target.value); update((x) => { x.classes[i].end = v; }); }}><option value={18}>17:00</option><option value={19}>17:30</option></select></td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="Etkinlikler ve yürüten" hint="Rutin etkinlikler ders sayılmaz. Bir sınıfta dersi başka öğretmen yürütüyorsa o sınıfın sütunundan seçin." actions={canEdit && <button className={btn} onClick={() => update((x) => { x.acts.push({ id: newId('a'), name: 'Yeni etkinlik', kind: 'ders', color: '#e9edf2', owner: 'SINIF', by: {} }); })}>+ Etkinlik ekle</button>}>
        <Table head={heads(['Renk', 'Etkinlik', 'Tür', 'Yürüten', ...S.classes.map((c) => c.name), ''])}>
          {S.acts.map((a, i) => (
            <tr key={a.id}>
              <td className={td}><input type="color" className="w-8 h-8 rounded border border-slate-200" disabled={off} value={a.color} aria-label={`${a.name} rengi`} onChange={(e) => { const v = e.target.value; update((x) => { x.acts[i].color = v; }); }} /></td>
              <td className={td}><TextInput className="w-60" disabled={off} value={a.name} aria-label="Etkinlik adı" onCommit={(v) => update((x) => { x.acts[i].name = v.trim() || a.name; })} /></td>
              <td className={td}><select className={field} disabled={off} value={a.kind} aria-label={`${a.name} türü`} onChange={(e) => { const v = e.target.value as typeof a.kind; update((x) => { x.acts[i].kind = v; }); }}><option value="ders">Ders</option><option value="rutin">Rutin</option></select></td>
              <td className={td}>{a.kind === 'ders' && <select className={field} disabled={off} value={a.owner} aria-label={`${a.name} yürüten`} onChange={(e) => { const v = e.target.value; update((x) => { x.acts[i].owner = v; }); }}>{ownerOptions}</select>}</td>
              {S.classes.map((c) => <td key={c.id} className={td}>{a.kind === 'ders' && <select className={field} disabled={off} value={a.by[c.id] || ''} aria-label={`${a.name} ${c.name}`} onChange={(e) => { const v = e.target.value; update((x) => { if (v) x.acts[i].by[c.id] = v; else delete x.acts[i].by[c.id]; }); }}><option value="">Varsayılan</option>{ownerOptions}</select>}</td>)}
              <td className={td}>{canEdit && S.acts.length > 1 && <button className={btn} onClick={() => confirm(`“${a.name}” silinsin mi? Programda bulunduğu kutucuklar boşalır.`) && update((x) => removeActivity(x, a.id))}>Sil</button>}</td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="Resmî tatiller" hint="Satır başına bir gün: YYYY-AA-GG, yarım gün için arkasına 0.5, sonra adı. 2027 dinî bayram tarihlerini Diyanet takviminden doğrulayın.">
        <textarea key={S.hol} rows={8} disabled={off} aria-label="Resmî tatiller" className={`${field} w-full font-mono`} defaultValue={S.hol} onBlur={(e) => { const v = e.target.value; if (v !== S.hol) update((x) => { x.hol = v; }); }} />
      </Card>

      {canEdit && <Card title="Başlangıç programına dön" hint="Program, sınıflar, etkinlikler, dinlenme ve tatiller sıfırlanır. Ücret, izin ve mesai kayıtları korunur." actions={<button className={`${btn} text-red-600`} onClick={onReset}>Programı sıfırla</button>} />}
    </div>
  );
};
