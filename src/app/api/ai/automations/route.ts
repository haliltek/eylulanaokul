import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { ACTIONS, EVENTS, SOURCES, deleteAutomation, describeTrigger, getAutomation, listAutomations, listRuns, saveAutomation, setEnabled } from '@/lib/ai/autoStore';
import { runAutomation } from '@/lib/ai/runner';
import { getSettings } from '@/lib/ai/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  const auth = await requireAdmin(request, 'ai', 'view');
  if ('error' in auth) return auth.error;
  const id = new URL(request.url).searchParams.get('runs');
  if (id !== null) return NextResponse.json({ success: true, data: listRuns(id || undefined, 60) });
  return NextResponse.json({
    success: true,
    data: {
      automations: listAutomations().map((a) => ({ ...a, when: describeTrigger(a.trigger) })),
      meta: { sources: SOURCES, actions: ACTIONS, events: EVENTS, allowAutoPublish: getSettings().allowAutoPublish },
      recentRuns: listRuns(undefined, 15),
    },
  });
}

/** POST { action: save | toggle | delete | run, ... } */
export async function POST(request: Request) {
  const auth = await requireAdmin(request, 'ai', 'edit');
  if ('error' in auth) return auth.error;
  try {
    const b = await request.json();
    const { session } = auth;
    if (b.action === 'save') return NextResponse.json({ success: true, data: saveAutomation(b.automation, session.username, session.perms) });
    if (b.action === 'toggle') return NextResponse.json({ success: true, data: setEnabled(String(b.id), !!b.enabled) });
    if (b.action === 'delete') { deleteAutomation(String(b.id)); return NextResponse.json({ success: true }); }
    if (b.action === 'run') {
      const a = getAutomation(String(b.id));
      if (!a) return NextResponse.json({ success: false, error: 'Otomasyon bulunamadı.' }, { status: 404 });
      return NextResponse.json({ success: true, data: await runAutomation(a, { trigger: 'manual', by: session.username }) });
    }
    return NextResponse.json({ success: false, error: 'Geçersiz işlem' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
