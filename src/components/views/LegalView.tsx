import React from 'react';
import Link from 'next/link';

/**
 * Yasal metin sayfası. Metin biçimi: "## " ara başlık, "- " madde, boş satır paragraf.
 * Yer tutucular ({okul_adi} vb.) sayfa tarafından doldurulmuş olarak gelir.
 */
export function LegalView({ title, updatedAt, body }: { title: string; updatedAt?: string; body: string }) {
  const blocks = (body || '').replace(/\r\n/g, '\n').split(/\n\s*\n/);
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16">
      <article className="bg-white/80 rounded-2xl border border-amber-100 shadow-sm p-6 sm:p-10">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0E4984]">{title}</h1>
        {updatedAt && <p className="text-xs text-slate-500 mt-2">Son güncelleme: {updatedAt}</p>}
        <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-700">
          {blocks.map((block, i) => {
            const lines = block.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
            if (!lines.length) return null;
            const out: React.ReactNode[] = [];
            let items: string[] = [];
            let para: string[] = [];
            const flushList = () => {
              if (items.length) out.push(<ul key={`u${out.length}`} className="list-disc pl-6 space-y-1">{items.map((t, j) => <li key={j}>{t}</li>)}</ul>);
              items = [];
            };
            const flushPara = () => {
              if (para.length) out.push(<p key={`p${out.length}`}>{para.join(' ')}</p>);
              para = [];
            };
            for (const l of lines) {
              const t = l.trim();
              if (t.startsWith('## ')) {
                flushList(); flushPara();
                out.push(<h2 key={`h${out.length}`} className="text-lg font-bold text-slate-900 pt-3">{t.slice(3)}</h2>);
              } else if (t.startsWith('- ')) {
                flushPara();
                items.push(t.slice(2));
              } else {
                flushList();
                para.push(t);
              }
            }
            flushList(); flushPara();
            return <React.Fragment key={i}>{out}</React.Fragment>;
          })}
        </div>
        <nav className="mt-10 pt-6 border-t border-slate-100 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#0E4984]">
          <Link href="/kvkk-aydinlatma-metni" className="hover:underline">KVKK Aydınlatma Metni</Link>
          <Link href="/gizlilik-politikasi" className="hover:underline">Gizlilik Politikası</Link>
          <Link href="/cerez-politikasi" className="hover:underline">Çerez Politikası</Link>
          <Link href="/iletisim" className="hover:underline">İletişim</Link>
        </nav>
      </article>
    </main>
  );
}

export function ThanksView({ data, phone, whatsapp }: {
  data: { title: string; text: string; note: string; primaryText: string; primaryLink: string; secondaryText: string; secondaryLink: string };
  phone?: string;
  whatsapp?: string;
}) {
  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 pb-20 text-center">
      <div className="bg-white/90 rounded-3xl border border-amber-100 shadow-sm p-8 sm:p-12">
        <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <svg className="w-10 h-10" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
        </div>
        <h1 className="mt-6 text-3xl font-bold text-[#0E4984]">{data.title}</h1>
        <p className="mt-3 text-lg text-slate-700">{data.text}</p>
        {data.note && <p className="mt-2 text-sm text-slate-500">{data.note}</p>}
        {(phone || whatsapp) && (
          <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm font-bold">
            {phone && <a href={`tel:${phone.replace(/\s/g, '')}`} className="px-4 py-2 rounded-full border border-[#0E4984]/30 text-[#0E4984] hover:bg-[#0E4984]/5">{phone}</a>}
            {whatsapp && <a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-full border border-emerald-600/30 text-emerald-700 hover:bg-emerald-50">WhatsApp</a>}
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {data.primaryText && <Link href={data.primaryLink || '/'} className="px-6 py-3 rounded-full bg-[#E5880B] text-white font-bold shadow-md hover:bg-[#cf7a08]">{data.primaryText}</Link>}
          {data.secondaryText && <Link href={data.secondaryLink || '/'} className="px-6 py-3 rounded-full bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-50">{data.secondaryText}</Link>}
        </div>
      </div>
    </main>
  );
}
