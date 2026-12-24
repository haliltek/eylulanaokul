import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { MODELS, getUsage, publicSettings, saveSettings } from '@/lib/ai/store';
import { callClaude } from '@/lib/ai/claude';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin(request, 'ai_settings', 'view');
  if ('error' in auth) return auth.error;
  return NextResponse.json({ success: true, data: { settings: publicSettings(), models: MODELS, usage: getUsage() } });
}

/** POST { action: 'save', ...ayarlar, apiKey? } | { action: 'test' } */
export async function POST(request: Request) {
  const auth = await requireAdmin(request, 'ai_settings', 'edit');
  if ('error' in auth) return auth.error;
  try {
    const b = await request.json();
    if (b.action === 'test') {
      const r = await callClaude({ system: 'Tek kelimeyle yanıt ver.', messages: [{ role: 'user', content: 'Merhaba de.' }], maxTokens: 20 });
      const t = r.content.map((x: any) => x.text || '').join('').trim();
      return NextResponse.json({ success: true, data: { reply: t } });
    }
    saveSettings(b);
    return NextResponse.json({ success: true, data: { settings: publicSettings() } });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
