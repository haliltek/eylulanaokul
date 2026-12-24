'use client';

import React, { useEffect, useState } from 'react';
import type { StaffData } from '@/lib/staff/types';

export interface TabProps {
  S: StaffData;
  canEdit: boolean;
  /** Taslağı değiştirir; kayıt kısa süre sonra kendiliğinden yapılır. */
  update: (fn: (draft: StaffData) => void) => void;
}

export const field = 'px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0E4984]/30 focus:border-[#0E4984] disabled:bg-slate-50 disabled:text-slate-500';
export const btn = 'px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-50';
export const btnPrimary = 'px-4 py-2 rounded-lg bg-[#0E4984] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50';
export const th = 'px-3 py-2.5 text-left font-bold whitespace-nowrap';
export const td = 'px-3 py-2 align-middle';
export const right = ' text-right tabular-nums whitespace-nowrap';

export const Card: React.FC<{ title?: string; hint?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }> = ({ title, hint, actions, children }) => (
  <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 min-w-0">
    {(title || actions) && (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-3xl">
          {title && <h2 className="font-bold text-slate-900">{title}</h2>}
          {hint && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{hint}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-end gap-2">{actions}</div>}
      </div>
    )}
    {children}
  </section>
);

export const Table: React.FC<{ head: React.ReactNode; children: React.ReactNode; foot?: React.ReactNode }> = ({ head, children, foot }) => (
  <div className="overflow-x-auto border border-slate-200 rounded-lg">
    <table className="w-full text-sm">
      <thead className="bg-slate-50 text-[11px] text-slate-500">{head}</thead>
      <tbody className="divide-y divide-slate-100">{children}</tbody>
      {foot && <tfoot className="bg-slate-50 font-bold border-t border-slate-200">{foot}</tfoot>}
    </table>
  </div>
);

export const Notice: React.FC<{ ok?: boolean; children: React.ReactNode }> = ({ ok, children }) => (
  <div className={`px-4 py-2.5 rounded-lg text-xs font-semibold border leading-relaxed ${ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>{children}</div>
);

export const Label: React.FC<{ text: string; children: React.ReactNode }> = ({ text, children }) => (
  <label className="block text-xs font-semibold text-slate-600"><span className="block mb-1">{text}</span>{children}</label>
);

export const Lines: React.FC<{ rows: [string, React.ReactNode][] }> = ({ rows }) => (
  <dl className="text-sm divide-y divide-slate-100">
    {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-1.5"><dt className="text-slate-600">{k}</dt><dd className="font-semibold text-slate-800 text-right tabular-nums">{v}</dd></div>)}
  </dl>
);

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>;

/** Yazarken değil, alandan çıkınca (veya Enter ile) kaydeden metin alanı. */
export const TextInput: React.FC<InputProps & { value: string; onCommit: (v: string) => void }> = ({ value, onCommit, className = '', ...rest }) => {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <input {...rest} className={`${field} ${className}`} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
};

export const NumInput: React.FC<InputProps & { value: number; onCommit: (v: number) => void }> = ({ value, onCommit, className = 'w-24', ...rest }) => {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const commit = () => {
    const n = v.trim() === '' ? 0 : Number(v);
    if (!Number.isFinite(n) || n < 0) setV(String(value));
    else if (n !== value) onCommit(n);
    else setV(String(value));
  };
  return <input step="any" min={0} {...rest} type="number" className={`${field} text-right ${className}`} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
};

/** Tabloyu sekmeyle ayrılmış metin olarak panoya kopyalar (Excel'e yapıştırılır). */
export const CopyButton: React.FC<{ text: () => string; label?: string }> = ({ text, label = 'Tabloyu kopyala' }) => {
  const [msg, setMsg] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); setMsg('Kopyalandı'); } catch { setMsg('Kopyalanamadı'); }
    setTimeout(() => setMsg(''), 1500);
  };
  return <button type="button" className={btn} onClick={copy} title="Excel’e yapıştırabilirsiniz">{msg || label}</button>;
};
export const tsv = (rows: (string | number)[][]) => rows.map((r) => r.join('\t')).join('\n');
