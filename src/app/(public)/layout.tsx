import React from 'react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { FloatingActionButtons } from '@/components/common/FloatingActionButtons';
import { DecorativeLeaves } from '@/components/common/DecorativeLeaves';
import { AnalyticsTracker } from '@/components/common/AnalyticsTracker';
import { GoogleTags, MetaPixel } from '@/components/common/GoogleTags';
import { StructuredData } from '@/components/common/StructuredData';
import { siteBaseUrl } from '@/lib/seoMeta';
import db from '@/lib/db';

// İçerik yönetim panelinden anında güncellenir: sayfalar her istekte taze veriyle üretilir.
export const dynamic = 'force-dynamic';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await db.getSiteSettings();
  const layout = await db.getPage('layout');
  const seoGlobal = await db.getPage('seoGlobal');

  return (
    <div className="min-h-screen flex flex-col bg-[#FEFAF2] text-slate-800 font-sans antialiased relative selection:bg-[#E5880B] selection:text-white overflow-x-hidden">
      {/* Google Ads / Analytics etiketleri */}
      <GoogleTags ids={seoGlobal.googleTagIds} />
      <MetaPixel ids={seoGlobal.metaPixelIds} />
      <StructuredData
        baseUrl={siteBaseUrl(seoGlobal)}
        siteName={seoGlobal.siteName}
        logo={seoGlobal.logoImage}
        description={seoGlobal.defaultDescription}
        settings={settings}
      />

      {/* Canlı Ziyaretçi & Tıklama İzleyicisi */}
      <AnalyticsTracker />

      {/* Subtle organic leaves in corners */}
      <DecorativeLeaves />

      {/* Header */}
      <SiteHeader settings={settings} layout={layout} />

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        {children}
      </main>

      {/* Footer */}
      <SiteFooter settings={settings} layout={layout} />

      {/* Fixed WhatsApp & Quick Booking Action Buttons */}
      <FloatingActionButtons
        whatsappNumber={settings.whatsappNumber}
        phoneNumber={settings.phone}
        texts={layout.floating}
      />
    </div>
  );
}
