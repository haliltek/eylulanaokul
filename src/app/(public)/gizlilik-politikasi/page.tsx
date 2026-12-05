import React from 'react';
import db from '@/lib/db';
import { LegalView } from '@/components/views/LegalView';
import { pageMetadata } from '@/lib/seoMeta';
import { fillLegalPlaceholders } from '@/lib/legal';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMetadata('privacy', '/gizlilik-politikasi');
}

export default async function Page() {
  const page = await db.getPage('privacy');
  return <LegalView title={page.title} updatedAt={page.updatedAt} body={await fillLegalPlaceholders(page.body)} />;
}
