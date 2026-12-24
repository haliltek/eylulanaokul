import React from 'react';

/**
 * Blog yazısı için sade biçimlendirme (Markdown alt kümesi). Ham HTML kabul edilmez, bu yüzden güvenlidir.
 *   ## Başlık   ### Alt başlık   - madde   1. numaralı madde   **kalın**   *italik*   [metin](adres)
 * Bloklar boş satırla ayrılır.
 */
function safeHref(url: string): string | null {
  const u = url.trim();
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(u)) return u;
  return null;
}

function inline(text: string, keyPrefix: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyPrefix}-${i++}`;
    if (m[1] !== undefined) {
      const href = safeHref(m[2]);
      const external = href && /^https?:\/\//i.test(href);
      out.push(
        href ? (
          <a key={k} href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="text-[#0A3B69] font-semibold underline decoration-[#E2AD50] underline-offset-2 hover:text-[#E2AD50]">
            {m[1]}
          </a>
        ) : (
          m[1]
        ),
      );
    } else if (m[3] !== undefined) out.push(<strong key={k} className="font-bold text-slate-900">{m[3]}</strong>);
    else out.push(<em key={k}>{m[4]}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function RichText({ blocks }: { blocks: string[] }) {
  const nodes: React.ReactNode[] = [];
  blocks.forEach((raw, bi) => {
    const block = (raw || '').replace(/\r/g, '').trim();
    if (!block) return;
    const lines = block.split('\n');
    const isList = (re: RegExp) => lines.every((l) => re.test(l.trim()));
    const first = lines[0].trim();
    if (/^###\s+/.test(first) && lines.length === 1) {
      nodes.push(<h3 key={bi} className="text-lg sm:text-xl font-bold text-[#0A3B69] pt-2">{inline(first.replace(/^###\s+/, ''), `h3${bi}`)}</h3>);
    } else if (/^##\s+/.test(first) && lines.length === 1) {
      nodes.push(<h2 key={bi} className="text-xl sm:text-2xl font-extrabold text-[#0A3B69] pt-4">{inline(first.replace(/^##\s+/, ''), `h2${bi}`)}</h2>);
    } else if (isList(/^[-*•]\s+/)) {
      nodes.push(
        <ul key={bi} className="list-disc pl-6 space-y-1.5 marker:text-[#E2AD50]">
          {lines.map((l, li) => <li key={li}>{inline(l.trim().replace(/^[-*•]\s+/, ''), `u${bi}-${li}`)}</li>)}
        </ul>,
      );
    } else if (isList(/^\d+[.)]\s+/)) {
      nodes.push(
        <ol key={bi} className="list-decimal pl-6 space-y-1.5 marker:text-[#E2AD50] marker:font-bold">
          {lines.map((l, li) => <li key={li}>{inline(l.trim().replace(/^\d+[.)]\s+/, ''), `o${bi}-${li}`)}</li>)}
        </ol>,
      );
    } else {
      nodes.push(
        <p key={bi} className="leading-relaxed">
          {lines.map((l, li) => (
            <React.Fragment key={li}>
              {li > 0 && <br />}
              {inline(l, `p${bi}-${li}`)}
            </React.Fragment>
          ))}
        </p>,
      );
    }
  });
  return <>{nodes}</>;
}
