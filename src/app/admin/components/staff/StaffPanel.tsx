'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { StaffData } from '@/lib/staff/types';
import { Notice } from './shared';
import { ProgramTab } from './ProgramTab';
import { PayTab } from './PayTab';
import { RestTab } from './RestTab';
import { OvertimeTab } from './OvertimeTab';
import { LeaveTab } from './LeaveTab';
import { SetupTab } from './SetupTab';
import { RulesTab } from './RulesTab';

const TABS = [
  { key: 'program', label: 'Ders programı' },
  { key: 'pay', label: 'Maaş, ek ders, yemek' },
  { key: 'rest', label: 'Dinlenme' },
  { key: 'overtime', label: 'Fazla mesai' },
  { key: 'leave', label: 'İzin' },
  { key: 'setup', label: 'Öğretmen ve etkinlikler' },
  { key: 'rules', label: 'Kurallar' },
] as const;

type Status = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';
const STATUS: Record<Status, string> = { idle: '', dirty: 'Kaydediliyor…', saving: 'Kaydediliyor…', saved: 'Kaydedildi', error: 'Kaydedilemedi' };

/** Panelden çıkarken başlayan son kayıt; geri dönüldüğünde önce onun bitmesi beklenir. */
let lastSave: Promise<unknown> = Promise.resolve();

async function api(body?: unknown) {
  const res = await fetch('/api/staff', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const json = await res.json().catch(() => ({ success: false, error: 'Sunucu yanıtı okunamadı' }));
  if (!json.success) throw Object.assign(new Error(json.error || 'İşlem başarısız'), { status: res.status });
  return json.data;
}

export const StaffPanel: React.FC<{ canEdit: boolean }> = ({ canEdit }) => {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('program');
  const [S, setS] = useState<StaffData | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const cur = useRef<StaffData | null>(null);
  const rev = useRef(0);
  const dirty = useRef(false);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const adopt = (f: { rev: number; data: StaffData }) => { rev.current = f.rev; cur.current = f.data; dirty.current = false; setS(f.data); };

  const load = useCallback(async () => {
    try { await lastSave; adopt(await api()); } catch (e: any) { setError(e.message); }
  }, []);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!dirty.current || saving.current || !cur.current) return;
    dirty.current = false;
    saving.current = true;
    setStatus('saving');
    try {
      const job = api({ action: 'save', rev: rev.current, data: cur.current });
      rev.current = (await job).rev;
      setError('');
      setStatus(dirty.current ? 'dirty' : 'saved');
    } catch (e: any) {
      if (e.status === 409) {
        setStatus('idle');
        setError('Bu kayıtlar başka bir oturumda değiştirilmiş. Güncel hâli yüklendi; son değişikliğinizi yeniden yapın.');
        try { adopt(await api()); } catch { /* üstteki uyarı yeterli */ }
      } else {
        dirty.current = true; // veri ekranda durur, yeniden denenebilir
        setStatus('error');
        setError(e.message);
      }
      return;
    } finally { saving.current = false; }
    if (dirty.current) flush();
  }, []);

  /** Sekmeden çıkarken bekleyen tüm değişiklikleri kaydeder; hata olursa ısrar etmez. */
  const drain = useCallback(async () => {
    while (dirty.current || saving.current) {
      await flush();
      if (dirty.current && !saving.current) return;
      await new Promise((r) => setTimeout(r, 50));
    }
  }, [flush]);

  const update = useCallback((fn: (d: StaffData) => void) => {
    if (!canEdit || !cur.current) return;
    const next = structuredClone(cur.current);
    fn(next);
    cur.current = next;
    dirty.current = true;
    setS(next);
    setStatus('dirty');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  }, [canEdit, flush]);

  useEffect(() => {
    load();
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current || saving.current) { flush(); e.preventDefault(); } };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); lastSave = drain(); };
  }, [load, flush, drain]);

  const reset = async () => {
    if (!confirm('Program, sınıflar, etkinlikler, dinlenme çizelgesi ve tatiller okulun başlangıç programına döner. Ücret, izin ve mesai kayıtları korunur. Devam edilsin mi?')) return;
    if (dirty.current || saving.current) { setError('Önce bekleyen kaydın tamamlanmasını bekleyin.'); return; }
    try { adopt(await api({ action: 'reset_program', rev: rev.current })); setStatus('saved'); setError(''); } catch (e: any) { setError(e.message); }
  };

  const p = S && { S, canEdit, update };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto rounded-lg bg-white border border-slate-200 p-1">
          <div className="inline-flex" role="tablist" aria-label="Ders programı ve personel">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`px-3.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition ${tab === t.key ? 'bg-[#0E4984] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{t.label}</button>
            ))}
          </div>
        </div>
        <span aria-live="polite" className={`text-xs font-semibold ${status === 'error' ? 'text-red-600' : 'text-slate-500'}`}>
          {canEdit ? STATUS[status] : 'Salt okunur'}
          {status === 'error' && <button className="ml-2 underline" onClick={flush}>Yeniden dene</button>}
        </span>
      </div>
      {error && <Notice>{error}</Notice>}
      {!p && !error && <p className="py-10 text-center text-sm text-slate-400">Yükleniyor…</p>}
      {p && tab === 'program' && <ProgramTab {...p} />}
      {p && tab === 'pay' && <PayTab {...p} />}
      {p && tab === 'rest' && <RestTab {...p} />}
      {p && tab === 'overtime' && <OvertimeTab {...p} />}
      {p && tab === 'leave' && <LeaveTab {...p} />}
      {p && tab === 'setup' && <SetupTab {...p} onReset={reset} />}
      {tab === 'rules' && <RulesTab />}
    </div>
  );
};
