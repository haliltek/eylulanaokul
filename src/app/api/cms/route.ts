import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { isPageKey } from '@/data/content';
import { requireAdmin } from '@/lib/requireAdmin';
import { can } from '@/lib/perms';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cms?section=<sayfa>   → sayfanın sitede görünen içeriği (herkese açık)
 * GET /api/cms?section=settings  → site ayarları (herkese açık)
 * GET /api/cms                   → tüm veri deposu (yalnız yönetici; veli başvuruları gibi kişisel veri içerir)
 */
export async function GET(request: Request) {
  try {
    const section = new URL(request.url).searchParams.get('section');
    if (!section) {
      const auth = await requireAdmin(request, 'cms', 'view');
      if ('error' in auth) return auth.error;
      const store: any = { ...(await db.getStore()), pages: await db.getAllPages() };
      // Kişisel veriler yalnız "Mesajlar & Başvurular" yetkisi olanlara
      if (!can(auth.session.perms, 'messages', 'view')) { store.crmLeads = []; store.jobApplications = []; }
      return NextResponse.json({ success: true, data: store });
    }
    if (section === 'settings') return NextResponse.json({ success: true, data: await db.getSiteSettings() });
    if (isPageKey(section)) return NextResponse.json({ success: true, data: await db.getPage(section) });
    return NextResponse.json({ success: false, error: 'Bilinmeyen bölüm' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/** POST { section, data } — yazma işlemleri middleware'de yönetici oturumuyla korunur. */
export async function POST(request: Request) {
  try {
    const { section, data } = await request.json();
    if (!section || data === undefined || data === null || typeof data !== 'object') {
      return NextResponse.json({ success: false, error: 'Bölüm ve veri zorunludur' }, { status: 400 });
    }
    if (JSON.stringify(data).length > 2_000_000) {
      return NextResponse.json({ success: false, error: 'İçerik çok büyük' }, { status: 413 });
    }
    let updated: unknown;
    if (section === 'settings') updated = await db.updateSiteSettings(data);
    else if (isPageKey(section)) updated = await db.updatePage(section, data);
    else return NextResponse.json({ success: false, error: 'Bilinmeyen bölüm' }, { status: 400 });
    return NextResponse.json({ success: true, message: 'İçerik başarıyla güncellendi', data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
