import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, authEnabled, parseSession } from '@/lib/adminAuth';
import { can, moduleForApi } from '@/lib/perms';

// Yazma işlemleri (POST/PUT/DELETE) yönetici girişi gerektiren API'ler
const PROTECTED_WRITE_API = ['/api/cms', '/api/blog', '/api/media', '/api/meals', '/api/settings', '/api/social', '/api/hr', '/api/seo'];
// Okuması da kişisel veri içeren API'ler
const PROTECTED_READ_API = ['/api/crm'];
// Tüm yöntemleri yönetici girişi gerektiren API'ler (SEO ayarları, API anahtarları, personel verileri)
const PROTECTED_ALL_API = ['/api/seo', '/api/users', '/api/ai', '/api/staff'];

/** Sayfa yolunu kök şablona iletir (etiketler yönetim panelinde yüklenmesin diye). */
function pass(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set('x-pathname', req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export async function middleware(req: NextRequest) {
  if (!authEnabled()) return pass(req);

  const { pathname } = req.nextUrl;
  const method = req.method;

  const isAdminPage = pathname === '/admin' || (pathname.startsWith('/admin/') && !pathname.startsWith('/admin/login'));
  const isWriteApi = method !== 'GET' && method !== 'HEAD' && PROTECTED_WRITE_API.some((p) => pathname.startsWith(p));
  // Ziyaretçi formu: POST /api/crm herkese açık; diğer yöntemler korumalı
  const isCrmProtected = PROTECTED_READ_API.some((p) => pathname.startsWith(p)) && method !== 'POST';

  const isAllProtected = PROTECTED_ALL_API.some((p) => pathname.startsWith(p));

  if (!isAdminPage && !isWriteApi && !isCrmProtected && !isAllProtected) return pass(req);

  const session = await parseSession(req.cookies.get(ADMIN_COOKIE)?.value);
  if (session) {
    // Rol yetkisi: GET/HEAD için "görüntüle", diğer yöntemler için "düzenle" seviyesi gerekir
    const mod = pathname.startsWith('/api/') ? moduleForApi(pathname) : null;
    if (mod && !can(session.perms, mod, method === 'GET' || method === 'HEAD' ? 'view' : 'edit')) {
      return NextResponse.json(
        { success: false, error: method === 'GET' || method === 'HEAD' ? 'Bu bölümü görüntüleme yetkiniz yok.' : 'Bu işlem için düzenleme yetkiniz yok.' },
        { status: 403 }
      );
    }
    return pass(req);
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ success: false, error: 'Yetkisiz erişim. Lütfen yönetici girişi yapın.' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/admin/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  // Statik dosyalar hariç tüm istekler
  matcher: ['/((?!_next/static|_next/image|images/|docs/|uploads/|favicon.ico|icon.png|apple-icon.png|robots.txt|sitemap.xml).*)'],
};
