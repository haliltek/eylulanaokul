import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import db from '@/lib/db';
import { ADMIN_COOKIE, authEnabled, parseSession } from '@/lib/adminAuth';
import { refreshSession } from '@/lib/userStore';
import { ANON_OWNER } from '@/lib/requireAdmin';
import { can } from '@/lib/perms';
import { AdminDashboardClient } from './AdminDashboardClient';

export const revalidate = 0; // Her zaman en taze CMS verisi

export default async function AdminPage() {
  let session = ANON_OWNER;
  if (authEnabled()) {
    const raw = await parseSession((await cookies()).get(ADMIN_COOKIE)?.value);
    const fresh = raw ? refreshSession(raw) : null;
    if (!fresh) redirect('/admin/login');
    session = fresh;
  }

  const store = await db.getStore();
  const seo = await db.getSeoData();
  const allData = {
    ...store,
    pages: await db.getAllPages(),
    // Kişisel veriler yalnız yetkili rollere gönderilir
    crmLeads: can(session.perms, 'messages', 'view') ? store.crmLeads : [],
    jobApplications: can(session.perms, 'messages', 'view') ? store.jobApplications : [],
    // API anahtarı tarayıcıya gönderilmez
    seo: { ...seo, serpbear: { ...seo.serpbear, apiKey: seo.serpbear.apiKey ? '••••••' : '' } },
  };

  return (
    <AdminDashboardClient
      initialData={allData}
      session={{ username: session.username, name: session.name, roleName: session.roleName, perms: session.perms }}
    />
  );
}
