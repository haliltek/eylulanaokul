import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/requireAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin(request, 'cms', 'none');
  if ('error' in auth) return auth.error;
  const { session } = auth;
  return NextResponse.json({ success: true, data: { username: session.username, name: session.name, roleId: session.roleId, roleName: session.roleName, perms: session.perms } });
}
