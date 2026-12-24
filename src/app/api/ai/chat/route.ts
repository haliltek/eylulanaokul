import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { chat, clearChat, getChat } from '@/lib/ai/chat';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  const auth = await requireAdmin(request, 'ai', 'view');
  if ('error' in auth) return auth.error;
  return NextResponse.json({ success: true, data: getChat(auth.session.username) });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, 'ai', 'edit');
  if ('error' in auth) return auth.error;
  try {
    const b = await request.json();
    if (b.action === 'clear') { clearChat(auth.session.username); return NextResponse.json({ success: true }); }
    const message = String(b.message || '').trim();
    if (!message) return NextResponse.json({ success: false, error: 'Mesaj boş.' }, { status: 400 });
    if (message.length > 8000) return NextResponse.json({ success: false, error: 'Mesaj çok uzun.' }, { status: 400 });
    const r = await chat(auth.session, message);
    return NextResponse.json({ success: true, data: r });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
