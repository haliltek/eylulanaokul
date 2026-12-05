import db from './db';
import { getSeoGlobal, siteBaseUrl } from './seoMeta';

/** Yasal metinlerdeki {okul_adi}, {adres}, {telefon}, {eposta}, {web} yer tutucularını doldurur. */
export async function fillLegalPlaceholders(text: string): Promise<string> {
  const s = await db.getSiteSettings();
  const g = await getSeoGlobal();
  const map: Record<string, string> = {
    okul_adi: s.schoolName || g.siteName,
    adres: s.address || '',
    telefon: s.phone || '',
    eposta: s.email || '',
    web: siteBaseUrl(g).replace(/^https?:\/\//, ''),
  };
  return (text || '').replace(/\{(okul_adi|adres|telefon|eposta|web)\}/g, (_, k: string) => map[k] || '');
}
