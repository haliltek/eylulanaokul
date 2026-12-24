import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { MODULES } from '@/lib/perms';
import { createUser, deleteRole, deleteUser, listRoles, listUsers, saveRole, updateUser } from '@/lib/userStore';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin(request, 'users', 'view');
  if ('error' in auth) return auth.error;
  return NextResponse.json({ success: true, data: { users: listUsers(), roles: listRoles(), modules: MODULES } });
}

/** POST { action: create_user | update_user | delete_user | save_role | delete_role, ... } */
export async function POST(request: Request) {
  const auth = await requireAdmin(request, 'users', 'edit');
  if ('error' in auth) return auth.error;
  try {
    const b = await request.json();
    switch (b.action) {
      case 'create_user':
        return NextResponse.json({ success: true, data: createUser(b) });
      case 'update_user':
        return NextResponse.json({ success: true, data: updateUser(String(b.id), b, auth.session.username) });
      case 'delete_user':
        deleteUser(String(b.id), auth.session.username);
        return NextResponse.json({ success: true });
      case 'save_role':
        return NextResponse.json({ success: true, data: saveRole(b) });
      case 'delete_role':
        deleteRole(String(b.id));
        return NextResponse.json({ success: true });
      default:
        return NextResponse.json({ success: false, error: 'Geçersiz işlem' }, { status: 400 });
    }
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
