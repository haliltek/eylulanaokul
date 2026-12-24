'use client';

import React, { useMemo, useState } from 'react';
import { analyse, DAYS, DAYS_FULL, firstName, isResting, lessonHours, num, responsible, SLOTS, slotTime, teacherOf } from '@/lib/staff/core';
import { Card, CopyButton, field, Label, Notice, right, Table, td, th, tsv, type TabProps } from './shared';

const range = (s: number) => `${slotTime(s)}–${slotTime(s + 1)}`;
const cellTh = 'border border-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-500 bg-slate-50';
const cellTd = 'border border-slate-200 p-1 align-top';

export const ProgramTab: React.FC<TabProps> = ({ S, canEdit, update }) => {
  const [view, setView] = useState('all');
  const X = useMemo(() => analyse(S), [S]);
  const act = (id?: string | null) => S.acts.find((a) => a.id === id);
  const names = (ids: string[]) => ids.map((t) => firstName(S, t)).join(', ');

  const setCell = (c: string, d: number, s: number, v: string) => update((x) => {
    x.prog[c][d][s] = v || null;
    delete x.ovr[`${c}|${d}|${s}`];
  });
  const options = useMemo(() => {
    const opt = (kind: string) => S.acts.filter((a) => (a.kind === 'rutin') === (kind === 'rutin')).map((a) => <option key={a.id} value={a.id}>{a.name}</option>);
    return <><option value="">—</option><optgroup label="Rutin">{opt('rutin')}</optgroup><optgroup label="Etkinlik / ders">{opt('ders')}</optgroup></>;
  }, [S.acts]);

  const copy = () => S.classes.map((c) => tsv([[c.name, ...DAYS_FULL.slice(0, 5)], ...Array.from({ length: c.end }, (_, s) => [range(s), ...DAYS.map((_, d) => {
    const r = responsible(S, c.id, d, s);
    return (act(S.prog[c.id]?.[d]?.[s])?.name || '') + (r.length ? ` (${names(r)})` : '');
  })])])).join('\n\n');

  const grid = (cell: (d: number, s: number) => React.ReactNode) => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] border-collapse">
        <thead><tr><th className={`${cellTh} w-24`}>Saat</th>{DAYS_FULL.slice(0, 5).map((d) => <th key={d} className={cellTh}>{d}</th>)}</tr></thead>
        <tbody>{Array.from({ length: SLOTS }, (_, s) => (
          <tr key={s}><td className="border border-slate-200 px-2 text-[11px] text-slate-500 whitespace-nowrap text-right tabular-nums">{range(s)}</td>{DAYS.map((_, d) => <React.Fragment key={d}>{cell(d, s)}</React.Fragment>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );

  const tid = view.startsWith('t:') ? view.slice(2) : '';
  const classes = view.startsWith('c:') ? S.classes.filter((c) => c.id === view.slice(2)) : S.classes;
  const taught = S.acts.filter((a) => a.kind === 'ders' && S.classes.some((c) => S.prog[c.id].some((day) => day.includes(a.id))));
  const count = (cid: string, test: (id: string | null) => boolean) => S.prog[cid].reduce((n, day) => n + day.filter(test).length, 0);

  return (
    <div className="space-y-5">
      <Card
        title="Haftalık uygulama programı"
        hint="Her hafta tekrar eden 30 dakikalık program. Kutucuktan etkinliği değiştirebilirsiniz; altında dersi yürüten ve dinlenmedeki öğretmen yazar."
        actions={<>
          <Label text="Görünüm">
            <select className={field} value={view} onChange={(e) => setView(e.target.value)}>
              <option value="all">Tüm sınıflar</option>
              {S.classes.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}
              {S.teachers.map((t) => <option key={t.id} value={`t:${t.id}`}>Öğretmen: {t.name}</option>)}
            </select>
          </Label>
          <CopyButton text={copy} label="Programı kopyala" />
        </>}
      >
        {X.issues.length
          ? <Notice><b>Kontrol edilmesi gerekenler</b><ul className="mt-1 list-disc pl-4 font-medium">{X.issues.map((i, n) => <li key={n}>{i.text}</li>)}</ul></Notice>
          : <Notice ok>Çakışma yok; her blokta sınıfta en az bir öğretmen var.</Notice>}
      </Card>

      {tid ? (
        <Card title={teacherOf(S, tid)?.name} hint={`Haftada ${X.blocks[tid] || 0} blok = ${num(lessonHours(X.blocks[tid] || 0))} ders saati`}>
          {grid((d, s) => {
            const x = X.sessions[tid]?.[`${d}|${s}`];
            const bad = x && (x.acts.length > 1 || isResting(S, tid, d, s) || !teacherOf(S, tid)?.gun[d]) ? 'ring-2 ring-red-500' : '';
            if (!x) return <td className={cellTd}>{isResting(S, tid, d, s) && <div className="rounded-md bg-emerald-50 text-emerald-800 text-xs font-semibold px-2 py-1.5 text-center">Dinlenme</div>}</td>;
            const a = act(S.prog[x.cls[0]][d][s]);
            return <td className={cellTd}><div className={`rounded-md text-xs font-bold text-slate-900 px-2 py-1.5 text-center ${bad}`} style={{ background: a?.color }}>{a?.name}<span className="block font-medium">{x.cls.map((c) => S.classes.find((k) => k.id === c)?.name).join(' + ')}</span></div></td>;
          })}
        </Card>
      ) : classes.map((c) => (
        <Card key={c.id} title={c.name} hint={`${c.sinif.map((t) => teacherOf(S, t)?.name).join(', ')}${c.ing ? ` · İngilizce: ${teacherOf(S, c.ing)?.name}` : ''}`}>
          {grid((d, s) => {
            if (s >= c.end) return <td className="border border-slate-200 bg-slate-50 text-center text-[11px] text-slate-400">Okul çıkışı</td>;
            const id = S.prog[c.id][d][s];
            const a = act(id);
            const r = responsible(S, c.id, d, s);
            const off = [...new Set([...c.sinif, ...(c.ing ? [c.ing] : [])])].filter((t) => isResting(S, t, d, s));
            return (
              <td className={cellTd}>
                <select
                  disabled={!canEdit} value={id || ''} onChange={(e) => setCell(c.id, d, s, e.target.value)} aria-label={`${c.name} ${DAYS_FULL[d]} ${slotTime(s)}`}
                  className={`w-full rounded-md px-1.5 py-1.5 text-xs text-slate-900 disabled:opacity-100 ${a?.kind === 'rutin' ? 'font-medium' : 'font-bold'} ${X.bad.has(`${c.id}|${d}|${s}`) ? 'ring-2 ring-red-500' : ''}`}
                  style={{ background: a?.color || '#fff' }}
                >{options}</select>
                <div className="px-1 pt-0.5 text-[11px] leading-tight text-slate-500">
                  {names(r)}{S.ovr[`${c.id}|${d}|${s}`] && ' (yerine)'}
                  {off.length > 0 && <span className="block font-semibold text-emerald-700">Dinlenme: {names(off)}</span>}
                </div>
              </td>
            );
          })}
        </Card>
      ))}

      <Card title="Haftalık etkinlik dağılımı" hint="Sınıf başına 30 dakikalık blok sayısı">
        <Table
          head={<tr><th className={th}>Etkinlik</th>{S.classes.map((c) => <th key={c.id} className={th + right}>{c.name}</th>)}</tr>}
          foot={<tr><td className={td}>Toplam ders</td>{S.classes.map((c) => { const n = count(c.id, (v) => act(v)?.kind === 'ders'); return <td key={c.id} className={td + right}>{n} blok ({num(n / 2, 1)} sa)</td>; })}</tr>}
        >
          {taught.map((a) => <tr key={a.id}><td className={td}>{a.name}</td>{S.classes.map((c) => <td key={c.id} className={td + right}>{count(c.id, (v) => v === a.id) || ''}</td>)}</tr>)}
        </Table>
      </Card>
    </div>
  );
};
