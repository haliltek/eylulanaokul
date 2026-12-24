'use client';

import React, { useMemo } from 'react';
import { analyse, DAYS_FULL, SLOTS, slotTime } from '@/lib/staff/core';
import { Card, CopyButton, field, Notice, Table, td, th, tsv, type TabProps } from './shared';

export const RestTab: React.FC<TabProps> = ({ S, canEdit, update }) => {
  const issues = useMemo(() => analyse(S).issues.filter((i) => i.type === 'rest' || i.type === 'cover'), [S]);
  const days = DAYS_FULL.slice(0, 5);
  const label = (r: number) => (r >= 0 ? `${slotTime(r)}–${slotTime(r + 2)}` : '');
  return (
    <Card
      title="Günlük 1 saatlik dinlenme çizelgesi"
      hint="Her öğretmen okulda olduğu her gün 1 saat (iki blok) dinlenir; dinlenme, sınıfta başka öğretmen bulunan saate konur. Çizelge imzalanıp personel dosyasında saklanmalıdır."
      actions={<CopyButton label="Çizelgeyi kopyala" text={() => tsv([['Öğretmen', ...days], ...S.teachers.map((t) => [t.name, ...days.map((_, d) => label(S.rest[t.id]?.[d] ?? -1))])])} />}
    >
      {issues.length
        ? <Notice><ul className="list-disc pl-4">{issues.map((i, n) => <li key={n}>{i.text}</li>)}</ul></Notice>
        : <Notice ok>Dinlenmeler ders saatine denk gelmiyor ve dinlenme sırasında sınıfta öğretmen kalıyor.</Notice>}
      <Table head={<tr><th className={th}>Öğretmen</th>{days.map((d) => <th key={d} className={th}>{d}</th>)}</tr>}>
        {S.teachers.map((t) => (
          <tr key={t.id}>
            <td className={`${td} font-semibold whitespace-nowrap`}>{t.name}</td>
            {days.map((day, d) => {
              const v = S.rest[t.id]?.[d] ?? -1;
              return (
                <td key={d} className={td}>
                  <select className={field} disabled={!canEdit} value={v} aria-label={`${t.name} ${day}`} onChange={(e) => update((x) => { (x.rest[t.id] ||= [-1, -1, -1, -1, -1])[d] = Number(e.target.value); })}>
                    <option value={-1}>—</option>
                    {Array.from({ length: SLOTS - 1 }, (_, s) => <option key={s} value={s}>{label(s)}</option>)}
                  </select>
                  {!t.gun[d] ? <div className="text-[11px] text-slate-400 mt-0.5">okulda değil</div> : v < 0 && <div className="text-[11px] font-semibold text-red-600 mt-0.5">dinlenme yok</div>}
                </td>
              );
            })}
          </tr>
        ))}
      </Table>
    </Card>
  );
};
