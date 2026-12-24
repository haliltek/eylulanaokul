import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { applyProposal, clearCustomCode, getCodeHistory, getCustomCode, listProposals, rejectProposal, revertProposal } from '@/lib/ai/codeStore';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin(request, 'ai_code', 'view');
  if ('error' in auth) return auth.error;
  return NextResponse.json({ success: true, data: { proposals: listProposals(), current: getCustomCode(), history: getCodeHistory() } });
}

/** POST { action: apply | reject | revert | clear, id } — yalnızca "AI Kod Onayı: Düzenle" yetkisi olanlar */
export async function POST(request: Request) {
  const auth = await requireAdmin(request, 'ai_code', 'edit');
  if ('error' in auth) return auth.error;
  try {
    const b = await request.json();
    const by = auth.session.username;
    if (b.action === 'apply') return NextResponse.json({ success: true, data: applyProposal(String(b.id), by) });
    if (b.action === 'reject') return NextResponse.json({ success: true, data: rejectProposal(String(b.id), by) });
    if (b.action === 'revert') return NextResponse.json({ success: true, data: revertProposal(String(b.id), by) });
    if (b.action === 'clear') { clearCustomCode(by); return NextResponse.json({ success: true }); }
    return NextResponse.json({ success: false, error: 'Geçersiz işlem' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
