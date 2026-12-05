'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ATTR_KEYS, getAttribution } from '@/lib/leadClient';

/**
 * Formlara eklenen gizli alanlar: form adı, kampanya kaynağı (UTM / gclid / fbclid) ve bot tuzağı.
 * JavaScript kapalıyken form klasik POST ile gönderildiğinde de bu alanlar sunucuya gider.
 */
export function LeadHiddenFields({ formName }: { formName: string }) {
  const [attr, setAttr] = useState<Record<string, string>>({});
  useEffect(() => setAttr(getAttribution() as Record<string, string>), []);
  return (
    <>
      <input type="hidden" name="formName" value={formName} />
      {[...ATTR_KEYS, 'landingPage', 'referrer'].map((k) => (
        <input key={k} type="hidden" name={k} value={attr[k] || ''} />
      ))}
      {/* Bot tuzağı: insanlar görmez ve doldurmaz */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>
          Web siteniz
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
    </>
  );
}

/** KVKK onay kutusu (aydınlatma metni bağlantılı). */
export function KvkkConsent({
  id,
  checked,
  onChange,
  text,
  className = '',
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  text?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-2 ${className}`}>
      <input
        type="checkbox"
        id={id}
        name="kvkk"
        value="on"
        required
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-4 h-4 rounded border-outline-variant text-secondary focus:ring-secondary cursor-pointer shrink-0"
      />
      <label htmlFor={id} className="font-body-sm text-xs text-on-surface-variant leading-snug cursor-pointer">
        <Link href="/kvkk-aydinlatma-metni" target="_blank" className="font-bold text-primary underline underline-offset-2">
          KVKK Aydınlatma Metni
        </Link>
        {'’ni okudum. '}
        {text || 'Talebim için benimle iletişime geçilmesini kabul ediyorum.'}
      </label>
    </div>
  );
}

/** JavaScript kapalıyken form hatası adres satırında döner (form_hata); burada gösterilir. */
export function useFormError(): [string, (v: string) => void] {
  const [err, setErr] = useState('');
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('form_hata');
      if (q) setErr(q.slice(0, 200));
    } catch { /* sessiz */ }
  }, []);
  return [err, setErr];
}
