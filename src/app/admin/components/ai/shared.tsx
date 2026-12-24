'use client';

export async function aiApi(url: string, body?: unknown) {
  const res = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const json = await res.json().catch(() => ({ success: false, error: 'Sunucu yanıtı okunamadı' }));
  if (!json.success) throw new Error(json.error || 'İşlem başarısız');
  return json.data;
}

export const fmtDate = (d?: string) => (d ? new Date(d).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' }) : '—');

export const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0E4984]/30 focus:border-[#0E4984]';

export const STATUS_BADGE: Record<string, string> = {
  success: 'bg-emerald-100 text-emerald-700',
  error: 'bg-red-100 text-red-700',
  skipped: 'bg-slate-200 text-slate-600',
};
export const STATUS_LABEL: Record<string, string> = { success: 'Başarılı', error: 'Hata', skipped: 'Atlandı' };

export const TOOL_LABEL: Record<string, string> = {
  create_blog_post: 'Blog yazısı oluşturdu', update_blog_post: 'Blog yazısını güncelledi', publish_blog_post: 'Blog yazısını yayınladı',
  update_page_text: 'Sayfa metnini değiştirdi', update_lead: 'Veli kaydını güncelledi', create_automation: 'Otomasyon kaydetti',
  delete_automation: 'Otomasyon sildi', run_automation: 'Otomasyon çalıştırdı', propose_site_code: 'Kod önerisi hazırladı (onay bekliyor)',
  propose_source_patch: 'Geliştirici paketi hazırladı (onay bekliyor)', list_blog_posts: 'Blog yazılarına baktı', get_blog_post: 'Blog yazısını okudu',
  list_leads: 'Veli formlarına baktı', list_job_applications: 'İş başvurularına baktı', list_media: 'Medyaya baktı', get_site_data: 'Site verisine baktı',
  get_page_content: 'Sayfa içeriğini okudu', list_automations: 'Otomasyonlara baktı',
};
