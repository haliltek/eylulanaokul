import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { getUsage, publicSettings, saveSettings } from '@/lib/ai/store';
import { callClaude } from '@/lib/ai/claude';
import { testGithub } from '@/lib/ai/devops';
import { getBilling, listModels } from '@/lib/ai/anthropicInfo';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin(request, 'ai_settings', 'view');
  if ('error' in auth) return auth.error;
  const m = await listModels();
  const settings = publicSettings();
  const models = m.models.some((x) => x.id === settings.model) ? m.models : [{ id: settings.model, label: settings.model }, ...m.models];
  return NextResponse.json({ success: true, data: { settings, models, modelsLive: m.live, modelsError: m.error, usage: getUsage() } });
}

/** POST { action: 'save', ...ayarlar, apiKey? } | { action: 'test' } */
export async function POST(request: Request) {
  const auth = await requireAdmin(request, 'ai_settings', 'edit');
  if ('error' in auth) return auth.error;
  try {
    const b = await request.json();
    if (b.action === 'models') {
      const m = await listModels(true);
      return NextResponse.json({ success: true, data: { models: m.models, modelsLive: m.live, modelsError: m.error } });
    }
    if (b.action === 'github_test') {
      return NextResponse.json({ success: true, data: { message: await testGithub() } });
    }
    if (b.action === 'billing') {
      return NextResponse.json({ success: true, data: await getBilling() });
    }
    if (b.action === 'test') {
      const typed = typeof b.apiKey === 'string' ? b.apiKey.trim() : '';
      const r = await callClaude({ system: 'Tek kelimeyle yanıt ver.', messages: [{ role: 'user', content: 'Merhaba de.' }], maxTokens: 20, apiKey: typed || undefined });
      const t = r.content.map((x: any) => x.text || '').join('').trim();
      return NextResponse.json({ success: true, data: { reply: t } });
    }
    saveSettings(b);
    return NextResponse.json({ success: true, data: { settings: publicSettings() } });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
