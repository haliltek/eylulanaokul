'use client';

import React, { useState } from 'react';
import { can, type PermMap } from '@/lib/perms';
import { ChatBox } from './ChatBox';
import { AutomationsPanel } from './AutomationsPanel';
import { CodePanel } from './CodePanel';
import { AiSettingsPanel } from './AiSettingsPanel';

export const AiPanel: React.FC<{ perms: PermMap; me: string }> = ({ perms }) => {
  const tabs = [
    { key: 'main', label: 'Asistan & Otomasyonlar', show: can(perms, 'ai', 'view') },
    { key: 'code', label: 'Kod Önerileri', show: can(perms, 'ai_code', 'view') },
    { key: 'settings', label: 'AI Ayarları', show: can(perms, 'ai_settings', 'view') },
  ].filter((t) => t.show);
  const [tab, setTab] = useState(tabs[0]?.key || 'main');
  const [refresh, setRefresh] = useState(0);

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-1.5 rounded-md text-xs font-bold transition ${tab === t.key ? 'bg-[#0E4984] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{t.label}</button>
        ))}
      </div>

      {tab === 'main' && (
        <div className="grid xl:grid-cols-5 gap-5 items-start">
          <div className="xl:col-span-3 order-2 xl:order-1"><AutomationsPanel perms={perms} refreshKey={refresh} /></div>
          <div className="xl:col-span-2 order-1 xl:order-2 xl:sticky xl:top-20"><ChatBox canEdit={can(perms, 'ai', 'edit')} onChanged={() => setRefresh((r) => r + 1)} /></div>
        </div>
      )}
      {tab === 'code' && <CodePanel canApprove={can(perms, 'ai_code', 'edit')} refreshKey={refresh} />}
      {tab === 'settings' && <AiSettingsPanel canEdit={can(perms, 'ai_settings', 'edit')} />}
    </div>
  );
};
