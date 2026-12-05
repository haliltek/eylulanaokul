import React from 'react';
import db from '@/lib/db';
import { ThanksView } from '@/components/views/LegalView';
import { pageMetadata } from '@/lib/seoMeta';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMetadata('thanks', '/tesekkurler');
}

export default async function Page() {
  const [page, settings] = await Promise.all([db.getPage('thanks'), db.getSiteSettings()]);
  return <ThanksView data={page} phone={settings.phone} whatsapp={settings.whatsappNumber} />;
}
