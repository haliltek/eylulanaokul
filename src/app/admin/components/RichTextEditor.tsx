'use client';

import React, { useRef } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
}

/** Blog yazısı için basit biçimlendirme çubuklu metin alanı (Markdown alt kümesi). */
export default function RichTextEditor({ value, onChange }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const apply = (fn: (sel: string) => { text: string; select?: [number, number] }, linePrefix = false) => {
    const el = ref.current;
    if (!el) return;
    let start = el.selectionStart;
    let end = el.selectionEnd;
    if (linePrefix) {
      // Satır başı işaretleri için seçimi tam satırlara genişlet
      start = value.lastIndexOf('\n', start - 1) + 1;
      const nl = value.indexOf('\n', end);
      end = nl === -1 ? value.length : nl;
    }
    const sel = value.slice(start, end);
    const r = fn(sel);
    onChange(value.slice(0, start) + r.text + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const s = r.select ? start + r.select[0] : start + r.text.length;
      const e = r.select ? start + r.select[1] : start + r.text.length;
      el.setSelectionRange(s, e);
    });
  };

  const wrap = (mark: string, placeholder: string) => apply((sel) => {
    const t = sel || placeholder;
    return { text: `${mark}${t}${mark}`, select: [mark.length, mark.length + t.length] };
  });
  const heading = (prefix: string) => apply((sel) => ({ text: `${prefix}${(sel || 'Başlık').replace(/^#{2,3}\s+/, '').replace(/\n+/g, ' ')}` }), true);
  const list = (ordered: boolean) => apply((sel) => {
    const lines = (sel || 'Madde').split('\n');
    return { text: lines.map((l, i) => `${ordered ? `${i + 1}. ` : '- '}${l.replace(/^([-*•]|\d+[.)])\s+/, '')}`).join('\n') };
  }, true);
  const link = () => {
    const url = typeof window !== 'undefined' ? window.prompt('Bağlantı adresi (https://... )', 'https://') : null;
    if (!url) return;
    apply((sel) => {
      const t = sel || 'bağlantı metni';
      return { text: `[${t}](${url.trim()})` };
    });
  };

  const btn = 'px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 text-[11px] font-semibold hover:bg-slate-100';
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
        <button type="button" className={btn} onClick={() => heading('## ')}>Başlık (H2)</button>
        <button type="button" className={btn} onClick={() => heading('### ')}>Alt Başlık (H3)</button>
        <button type="button" className={`${btn} font-black`} onClick={() => wrap('**', 'kalın metin')}>B</button>
        <button type="button" className={`${btn} italic`} onClick={() => wrap('*', 'italik metin')}>I</button>
        <button type="button" className={btn} onClick={() => list(false)}>• Madde Listesi</button>
        <button type="button" className={btn} onClick={() => list(true)}>1. Numaralı Liste</button>
        <button type="button" className={btn} onClick={link}>Bağlantı</button>
      </div>
      <textarea
        ref={ref}
        rows={14}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full p-2.5 border border-slate-200 rounded-lg font-normal leading-relaxed text-slate-800"
        placeholder="Paragrafları bir boş satırla ayırın. Başlık için ## , madde için - ile başlayın."
      />
      <p className="text-[11px] text-slate-500 mt-1">
        Paragraflar boş satırla ayrılır. <code>## Başlık</code>, <code>### Alt başlık</code>, <code>- madde</code>, <code>1. madde</code>, <code>**kalın**</code>, <code>[metin](https://adres)</code>
      </p>
    </div>
  );
}
