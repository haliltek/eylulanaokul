import React from 'react';
import type { SiteSettings } from '@/types/cms';

/**
 * Google yapılandırılmış verisi (JSON-LD): kurum (anaokulu) bilgisi + logo ve web sitesi adı.
 * Google arama sonuçlarında logo ve site adının doğru görünmesine yardımcı olur.
 */
export function StructuredData({ baseUrl, siteName, logo, description, settings }: {
  baseUrl: string;
  siteName: string;
  logo: string;
  description: string;
  settings: SiteSettings;
}) {
  const abs = (u: string) => (!u ? undefined : /^https?:\/\//.test(u) ? u : `${baseUrl}${u.startsWith('/') ? '' : '/'}${u}`);
  const sameAs = [settings.instagramUrl, settings.facebookUrl, settings.youtubeUrl, settings.linkedinUrl].filter(
    (u) => typeof u === 'string' && /^https?:\/\//.test(u),
  );
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Preschool',
    '@id': `${baseUrl}/#okul`,
    name: siteName || settings.schoolName,
    alternateName: settings.schoolName && settings.schoolName !== siteName ? settings.schoolName : undefined,
    url: `${baseUrl}/`,
    logo: abs(logo),
    image: abs(logo),
    description,
    telephone: settings.phone || undefined,
    email: settings.email || undefined,
    address: settings.address
      ? {
          '@type': 'PostalAddress',
          streetAddress: [settings.address, settings.addressDetail].filter(Boolean).join(', '),
          addressLocality: settings.district || undefined,
          addressRegion: settings.city || undefined,
          addressCountry: 'TR',
        }
      : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
  };
  const site = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${baseUrl}/#site`,
    name: siteName,
    url: `${baseUrl}/`,
    inLanguage: 'tr-TR',
    publisher: { '@id': `${baseUrl}/#okul` },
  };
  const json = JSON.stringify([org, site]).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
