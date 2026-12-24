import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getSeoGlobal, siteBaseUrl } from '@/lib/seoMeta';
import { GoogleTags, GtmNoScript, MetaPixel, MetaPixelNoScript } from '@/components/common/GoogleTags';
import { publicCustomCode } from '@/lib/ai/codeStore';
import './globals.css';

// Yazı tipleri derleme sırasında indirilmez (sunucu derlemesi Google Fonts'a bağlı kalmasın);
// tarayıcı aşağıdaki stil dosyasından yükler. Değişkenler globals.css içinde tanımlıdır.
export async function generateMetadata(): Promise<Metadata> {
  const g = await getSeoGlobal();
  const other: Record<string, string> = {};
  if (g.bingVerification) other['msvalidate.01'] = g.bingVerification;
  return {
    metadataBase: new URL(siteBaseUrl(g)),
    title: { default: g.defaultTitle, template: g.titleTemplate || '%s' },
    description: g.defaultDescription,
    applicationName: g.siteName,
    verification: {
      google: g.googleVerification || undefined,
      yandex: g.yandexVerification || undefined,
      other: Object.keys(other).length ? other : undefined,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Reklam/ölçüm etiketleri yalnız ziyaretçi sayfalarında (yönetim paneli ve giriş sayfası hariç)
  const pathname = (await headers()).get('x-pathname') || '';
  const isAdmin = pathname.startsWith('/admin');
  const g = isAdmin ? null : await getSeoGlobal();
  // Yönetici onayından geçmiş özel CSS/JS (AI Kod Önerileri); yönetim panelinde yüklenmez
  const custom = isAdmin ? { css: '', js: '' } : publicCustomCode();
  return (
    <html
      lang="tr"
      className="scroll-smooth"
    >
      <head>
        {g && <GoogleTags ids={g.googleTagIds} />}
        {g && <MetaPixel ids={g.metaPixelIds} />}
        {custom.css && <style id="ozel-css" dangerouslySetInnerHTML={{ __html: custom.css }} />}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Comfortaa:wght@700&family=Nunito:ital,wght@0,400;0,600;0,700;0,800;0,900;1,700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
        />
      </head>
      <body className="antialiased bg-[#FEFAF2] text-slate-800 font-sans selection:bg-[#E5880B] selection:text-white">
        {g && <GtmNoScript ids={g.googleTagIds} />}
        {g && <MetaPixelNoScript ids={g.metaPixelIds} />}
        {children}
        {custom.js && <script id="ozel-js" dangerouslySetInnerHTML={{ __html: custom.js }} />}
      </body>
    </html>
  );
}
