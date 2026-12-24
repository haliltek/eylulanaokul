import { NextResponse } from 'next/server';
import { authEnabled } from '@/lib/adminAuth';
import { requireAdmin } from '@/lib/requireAdmin';
import { getStaff, resetProgram, saveStaff, StaffConflictError } from '@/lib/staff/store';

export const dynamic = 'force-dynamic';

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Panel koruması kapalıysa (ADMIN_PASSWORD yok) personel verisi canlı ortamda hiç açılmaz. */
async function guard(request: Request, need: 'view' | 'edit') {
  if (!authEnabled() && process.env.NODE_ENV === 'production') {
    return { error: reply({ success: false, error: 'Personel verileri için yönetici şifresi (ADMIN_PASSWORD) tanımlı olmalıdır.' }, 403) };
  }
  return requireAdmin(request, 'staff', need);
}

export async function GET(request: Request) {
  const auth = await guard(request, 'view');
  if ('error' in auth) return auth.error;
  try {
    return reply({ success: true, data: getStaff() });
  } catch (e: any) {
    console.error('[staff] okunamadı:', e);
    return reply({ success: false, error: 'Personel kaydı okunamadı (data/staff.json).' }, 500);
  }
}

/** POST { action: save | reset_program, rev, data? } */
export async function POST(request: Request) {
  const auth = await guard(request, 'edit');
  if ('error' in auth) return auth.error;
  try {
    const b = await request.json();
    const by = auth.session.username;
    if (b.action === 'save') return reply({ success: true, data: { rev: saveStaff(b.data, Number(b.rev), by).rev } });
    if (b.action === 'reset_program') return reply({ success: true, data: resetProgram(Number(b.rev), by) });
    return reply({ success: false, error: 'Geçersiz işlem' }, 400);
  } catch (e: any) {
    return reply({ success: false, error: e.message }, e instanceof StaffConflictError ? 409 : 400);
  }
}
