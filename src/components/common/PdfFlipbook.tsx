'use client';

/**
 * PDF'i sayfa çevirme (flipbook) efektiyle gösteren kitapçık görüntüleyici.
 * Açık kaynak ve ticari kullanıma izinli kütüphaneler: PDF.js (Apache-2.0) sayfaları çizer,
 * StPageFlip / page-flip (MIT) sayfa çevirme efektini sağlar. Kütüphaneler yalnızca kitapçık açılınca yüklenir.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';

interface Props {
  url: string;
  title: string;
  onClose: () => void;
}

export function PdfFlipbook({ url, title, onClose }: Props) {
  const bookRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<import('page-flip').PageFlip | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [portrait, setPortrait] = useState(false);
  const [pageRatio, setPageRatio] = useState(1.414);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
        const doc = await pdfjs.getDocument({ url }).promise;
        if (cancelled) return;
        setProgress({ done: 0, total: doc.numPages });

        // Sayfaları ekran çözünürlüğüne uygun boyutta resme çevir
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.min(900, Math.max(420, Math.round(window.innerWidth / 2))) * dpr;
        const images: string[] = [];
        let ratio = 1.414;
        for (let i = 1; i <= doc.numPages; i++) {
          const p = await doc.getPage(i);
          const base = p.getViewport({ scale: 1 });
          if (i === 1) ratio = base.height / base.width;
          const viewport = p.getViewport({ scale: targetW / base.width });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Tarayıcı çizimi desteklemiyor');
          await p.render({ canvasContext: ctx, viewport }).promise;
          images.push(canvas.toDataURL('image/jpeg', 0.88));
          if (cancelled) return;
          setProgress({ done: i, total: doc.numPages });
        }

        setPageRatio(ratio);
        const { PageFlip } = await import('page-flip');
        if (cancelled || !bookRef.current) return;
        const w = 550;
        const flip = new PageFlip(bookRef.current, {
          width: w,
          height: Math.round(w * ratio),
          size: 'stretch',
          minWidth: 260,
          maxWidth: 900,
          minHeight: Math.round(260 * ratio),
          maxHeight: Math.round(900 * ratio),
          maxShadowOpacity: 0.45,
          showCover: true,
          usePortrait: true,
          mobileScrollSupport: false,
          flippingTime: 800,
        });
        flip.on('flip', (e) => setPage(Number(e.data) || 0));
        flip.on('changeOrientation', (e) => setPortrait(e.data === 'portrait'));
        flip.loadFromImages(images);
        flipRef.current = flip;
        setTotal(flip.getPageCount());
        setPortrait(flip.getOrientation() === 'portrait');
        setState('ready');
      } catch (err) {
        console.error('Kitapçık yüklenemedi', err);
        if (!cancelled) setState('error');
      }
    })();
    return () => {
      cancelled = true;
      try { flipRef.current?.destroy(); } catch { /* sessiz */ }
      flipRef.current = null;
    };
  }, [url]);

  const next = useCallback(() => flipRef.current?.flipNext(), []);
  const prev = useCallback(() => flipRef.current?.flipPrev(), []);

  // Klavye: ok tuşları ve Esc; arka plan kaydırmasını kilitle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, next, prev]);

  const label = (() => {
    if (!total) return '';
    if (portrait || page === 0 || page >= total - 1) return `${page + 1} / ${total}`;
    return `${page + 1}-${Math.min(page + 2, total)} / ${total}`;
  })();

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[100] bg-[#0b1f33]/90 backdrop-blur-sm flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 text-white">
        <h2 className="font-bold text-base sm:text-lg truncate">{title}</h2>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" /></svg>
            PDF İndir
          </a>
          <button type="button" onClick={onClose} aria-label="Kapat" className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center px-2 sm:px-16 pb-2">
        {state === 'loading' && (
          <div className="text-center text-white/90">
            <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-white/20 border-t-[#E5880B] animate-spin" />
            <p className="text-sm font-semibold">Kitapçık hazırlanıyor…</p>
            {progress.total > 0 && <p className="text-xs text-white/60 mt-1">{progress.done} / {progress.total} sayfa</p>}
          </div>
        )}
        {state === 'error' && (
          <div className="text-center text-white max-w-sm">
            <p className="font-semibold mb-3">Kitapçık bu tarayıcıda açılamadı.</p>
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block px-5 py-2.5 rounded-full bg-[#E5880B] text-white text-sm font-bold">PDF olarak aç</a>
          </div>
        )}
        <div
          className={`w-full h-full flex items-center justify-center ${state === 'ready' ? '' : 'invisible absolute'}`}
          style={{ maxWidth: `min(1100px, calc((100dvh - 150px) / ${pageRatio.toFixed(3)} * 2))` }}
        >
          <div ref={bookRef} className="w-full" />
        </div>

        {state === 'ready' && (
          <>
            <button type="button" onClick={prev} aria-label="Önceki sayfa" className="absolute left-1 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            </button>
            <button type="button" onClick={next} aria-label="Sonraki sayfa" className="absolute right-1 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </button>
          </>
        )}
      </div>

      <div className="py-3 text-center text-white/80 text-xs font-semibold">
        {state === 'ready' ? `${label} • Sayfayı çevirmek için köşesinden sürükleyin veya oklara tıklayın` : ' '}
      </div>
    </div>
  );
}
