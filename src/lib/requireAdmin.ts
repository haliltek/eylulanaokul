/** Node API rotalarında yetki denetimi: oturum çerezini okur ve kullanıcıyı kayıtla yeniden doğrular. */
import { NextResponse } from 'next/server';
import { authEnabled, sessionFromRequest, type Session } from './adminAuth';
import { can, allEdit, type Level, type ModuleKey } from './perms';
import { refreshSession } from './userStore';

export const ANON_OWNER: Session = { username: 'sistem', name: 'Sistem', roleId: 'owner', roleName: 'Süper Yönetici', perms: allEdit() };

export async function requireAdmin(request: Request, mod: ModuleKey, need: Level = 'view'): Promise<{ session: Session } | { error: NextResponse }> {
  if (!authEnabled()) return { session: ANON_OWNER };
  const raw = await sessionFromRequest(request);
  const session = raw ? refreshSession(raw) : null;
  if (!session) return { error: NextResponse.json({ success: false, error: 'Yetkisiz erişim. Lütfen yönetici girişi yapın.' }, { status: 401 }) };
  if (!can(session.perms, mod, need)) {
    return { error: NextResponse.json({ success: false, error: need === 'edit' ? 'Bu işlem için düzenleme yetkiniz yok.' : 'Bu bölümü görüntüleme yetkiniz yok.' }, { status: 403 }) };
  }
  return { session };
}
