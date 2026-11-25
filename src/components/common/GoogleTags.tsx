import React from 'react';

/**
 * Google etiketleri (Google Ads dönüşüm etiketi AW-…, Analytics G-…, Tag Manager GTM-…).
 * Kimlikler Yönetim Paneli > Sayfa Editörü > Genel SEO Ayarları'ndan yönetilir.
 * React 19, async <script src> etiketlerini otomatik olarak sayfanın <head> bölümüne taşır.
 */
const GTAG_RE = /^(AW|G|GT|DC)-[A-Z0-9-]+$/i;
const GTM_RE = /^GTM-[A-Z0-9]+$/i;

export function GoogleTags({ ids }: { ids: string[] }) {
  const clean = (ids || []).map((x) => String(x).trim().toUpperCase()).filter(Boolean);
  const gtag = clean.filter((x) => GTAG_RE.test(x));
  const gtm = clean.filter((x) => GTM_RE.test(x));
  if (!gtag.length && !gtm.length) return null;

  const init = [
    'window.dataLayer = window.dataLayer || [];',
    ...(gtag.length
      ? ['function gtag(){dataLayer.push(arguments);}', "gtag('js', new Date());", ...gtag.map((id) => `gtag('config', '${id}');`)]
      : []),
    ...gtm.map((id) => `dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});`),
  ].join('\n');

  return (
    <>
      <script id="google-tags-init" dangerouslySetInnerHTML={{ __html: init }} />
      {gtag.length > 0 && <script async src={`https://www.googletagmanager.com/gtag/js?id=${gtag[0]}`} />}
      {gtm.map((id) => (
        <script key={id} async src={`https://www.googletagmanager.com/gtm.js?id=${id}`} />
      ))}
    </>
  );
}
