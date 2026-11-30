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

const PIXEL_RE = /^\d{6,20}$/;

/** Meta (Facebook/Instagram) Pixel. Kimlikler Genel SEO Ayarları'ndan yönetilir. */
export function MetaPixel({ ids }: { ids: string[] }) {
  const clean = (ids || []).map((x) => String(x).trim()).filter((x) => PIXEL_RE.test(x));
  if (!clean.length) return null;
  const init = [
    "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};",
    "if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;",
    "t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');",
    ...clean.map((id) => `fbq('init', '${id}');`),
    "fbq('track', 'PageView');",
  ].join('\n');
  return (
    <>
      <script id="meta-pixel-init" dangerouslySetInnerHTML={{ __html: init }} />
      <noscript>
        {clean.map((id) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={id} height="1" width="1" style={{ display: 'none' }} alt="" src={`https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1`} />
        ))}
      </noscript>
    </>
  );
}
