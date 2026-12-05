import { NextResponse } from 'next/server';
import db from '@/lib/db';
import type { LeadAttribution } from '@/types/cms';

export async function GET() {
  try {
    const leads = await db.getCrmLeads();
    return NextResponse.json({ success: true, data: leads });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

const FORM_NAMES = ['sizi_arayalim', 'iletisim_formu'];
const ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid', 'landingPage', 'referrer'] as const;
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
const truthy = (v: unknown) => v === true || v === 'true' || v === 'on' || v === '1';

/** Herkese açık form uç noktası: JSON (site formları) veya klasik form gönderimi (JavaScript kapalıysa). */
export async function POST(request: Request) {
  const ctype = request.headers.get('content-type') || '';
  const isHtmlForm = ctype.includes('application/x-www-form-urlencoded') || ctype.includes('multipart/form-data');
  try {
    let body: Record<string, unknown>;
    if (isHtmlForm) {
      const fd = await request.formData();
      body = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '']));
      // Gizli alanlardaki kampanya bilgileri
      body.attribution = Object.fromEntries(ATTR_KEYS.map((k) => [k, body[k]]));
    } else {
      body = await request.json();
    }

    // Bot tuzağı: görünmeyen alan doldurulduysa kaydetmeden başarılı dön
    if (str(body.website, 200)) return done(request, isHtmlForm, '', 'sizi_arayalim');

    const parentName = str(body.parentName, 80);
    const phone = str(body.phone, 30);
    const digits = phone.replace(/\D/g, '');
    const email = str(body.email, 120);
    if (parentName.length < 2) return fail(request, isHtmlForm, 'Lütfen adınızı ve soyadınızı yazın.');
    if (digits.length < 10 || digits.length > 13) return fail(request, isHtmlForm, 'Lütfen geçerli bir telefon numarası yazın (ör. 05xx xxx xx xx).');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(request, isHtmlForm, 'E-posta adresi geçerli görünmüyor.');
    if (!truthy(body.kvkk)) return fail(request, isHtmlForm, 'Devam etmek için KVKK Aydınlatma Metni’ni okuduğunuzu onaylayın.');

    const formName = FORM_NAMES.includes(String(body.formName)) ? String(body.formName) : 'web_form';
    const rawId = str(body.eventId, 64);
    const eventId = /^[A-Za-z0-9-]{8,64}$/.test(rawId) ? rawId : crypto.randomUUID();
    const rawAttr = (body.attribution && typeof body.attribution === 'object' ? body.attribution : {}) as Record<string, unknown>;
    const attribution: LeadAttribution = {};
    for (const k of ATTR_KEYS) {
      const v = str(rawAttr[k], 200);
      if (v) attribution[k] = v;
    }

    await db.createCrmLead({
      parentName,
      phone,
      email: email || undefined,
      childName: str(body.childName, 80),
      childAge: Number(body.childAge) || 0,
      desiredClass: str(body.desiredClass, 60) || undefined,
      source: formName,
      formName,
      eventId,
      kvkkConsentAt: new Date().toISOString(),
      attribution: Object.keys(attribution).length ? attribution : undefined,
      notes: str(body.notes, 2000),
    });

    // Gerçek dönüşüm sayacı (panel > SEO > analitik)
    await db.recordAnalyticsEvent({ type: 'click', label: `Form gönderildi: ${formName}`, targetPath: '/tesekkurler', category: 'Form' }).catch(() => {});

    return done(request, isHtmlForm, eventId, formName);
  } catch (error: any) {
    console.error('Form kaydı hatası', error);
    return fail(request, isHtmlForm, 'Gönderim sırasında bir hata oluştu. Lütfen tekrar deneyin.', 500);
  }
}

/** Göreli adrese 303 yönlendirme (proxy arkasında alan adı/protokol karışmasın). */
function seeOther(location: string) {
  return new NextResponse(null, { status: 303, headers: { Location: location } });
}

function done(request: Request, isHtmlForm: boolean, eventId: string, formName: string) {
  if (isHtmlForm) return seeOther(`/tesekkurler?form=${formName}`);
  return NextResponse.json({ success: true, message: 'Başvurunuz başarıyla alındı', eventId });
}

function fail(request: Request, isHtmlForm: boolean, error: string, status = 400) {
  if (isHtmlForm) {
    let back = '/iletisim';
    try { back = new URL(request.headers.get('referer') || '').pathname || back; } catch { /* varsayılan */ }
    const hash = back.startsWith('/iletisim') ? '#iletisim-formu' : '#basvuru-formu';
    return seeOther(`${back}?form_hata=${encodeURIComponent(error)}${hash}`);
  }
  return NextResponse.json({ success: false, error }, { status });
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Kayıt ID zorunludur' }, { status: 400 });
    }

    const updated = await db.updateCrmLead(id, updates);
    return NextResponse.json({ success: true, message: 'Başvuru güncellendi', data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Silinecek mesaj ID zorunludur' }, { status: 400 });
    }

    const deleted = await db.deleteCrmLead(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Mesaj bulunamadı' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Mesaj başarıyla silindi' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
