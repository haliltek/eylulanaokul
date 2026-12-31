'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { submitLead } from '@/lib/leadClient';
import { KvkkConsent, LeadHiddenFields, useFormError } from '@/components/common/LeadFormExtras';
import Link from 'next/link';
import { EnrollmentPageData } from '@/types/cms';
import { list, hasLink } from '@/lib/content';

interface EnrollmentViewProps {
  data: EnrollmentPageData;
  whatsappNumber?: string;
}

const STEP_ICONS = ['assignment', 'school', 'verified'];

export const EnrollmentView: React.FC<EnrollmentViewProps> = ({ data, whatsappNumber }) => {
  const { header, steps, scheduleTourCard, faq, notice, quickCall, faqTitle, playGroup } = data;
  const waDigits = (whatsappNumber || '').replace(/[^0-9]/g, '');
  const playGroupHref = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(playGroup?.whatsappMessage || '')}` : '';

  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useFormError();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentName || !parentPhone || !kvkkAccepted) return;
    setSubmitting(true);
    setError('');
    const res = await submitLead('sizi_arayalim', {
      parentName,
      phone: parentPhone,
      kvkk: kvkkAccepted,
      notes: 'Kayıt ve Başvuru sayfasından “Sizi Arayalım” talebi bırakıldı.',
      website: ((e.currentTarget as HTMLFormElement).elements.namedItem('website') as HTMLInputElement | null)?.value || '',
    });
    setSubmitting(false);
    if (res.ok) router.push('/tesekkurler?form=sizi_arayalim');
    else setError(res.error || 'Gönderim tamamlanamadı.');
  };

  const stepsToRender = list(steps);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-16 space-y-9 sm:space-y-12">
      <div className="flex flex-col w-full">
        <section className="relative w-full overflow-hidden rounded-lg bg-surface-container-lowest p-6 sm:p-10 lg:p-12 shadow-sm">
          <div className="pointer-events-none absolute -top-12 -right-12 w-64 h-64 rounded-full bg-secondary-fixed/30 blur-2xl"></div>
          <div className="pointer-events-none absolute bottom-0 left-1/3 w-80 h-80 rounded-full bg-tertiary-fixed/20 blur-3xl"></div>

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container text-primary font-label-sm text-label-sm mb-4">
              <span className="inline-block w-2 h-2 rounded-full bg-secondary-container"></span>
              {header?.badge}
            </div>
            <h1 className="font-headline-xl text-headline-xl text-primary tracking-tight font-comfortaa">
              {header?.title}
            </h1>
            <p className="font-headline-sm text-headline-sm text-secondary-container mt-1 font-semibold">
              {header?.subtitle}
            </p>
            <p className="font-body-lg text-body-lg text-on-surface-variant mt-4 leading-relaxed">
              {header?.description}
            </p>
          </div>

          {/* Ücretsiz Oyun Grubu bilgi kutusu: WhatsApp bağlantısı whatsapp_click olayını link_location=kayit_oyun_grubu ile gönderir */}
          {playGroup?.text && (
            <div className="relative z-10 mt-6 max-w-3xl rounded-lg border border-secondary-container/40 bg-secondary-fixed/40 px-5 py-4 flex items-start gap-3" data-purpose="play-group-info">
              <span className="material-symbols-outlined text-secondary-container text-2xl flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>
                toys
              </span>
              <p className="font-body-md text-body-md text-primary leading-relaxed">
                <strong className="font-bold">{playGroup.title}</strong>{' '}
                {playGroup.text}{' '}
                {playGroupHref && playGroup.linkText ? (
                  <a
                    href={playGroupHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-location="kayit_oyun_grubu"
                    className="font-bold underline decoration-secondary-container underline-offset-2 hover:text-secondary-container"
                  >
                    {playGroup.linkText}
                  </a>
                ) : (
                  playGroup.linkText
                )}
              </p>
            </div>
          )}

          {/* 3-Step Enrollment Flow */}
          <div className="relative z-10 mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {stepsToRender.map((st, idx) => {
              const body = (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <span className="flex items-center justify-center w-12 h-12 rounded-full bg-secondary-container text-on-secondary font-headline-sm text-headline-sm shadow-sm group-hover:scale-105 transition-transform font-bold">
                      {st.stepNumber || `0${idx + 1}`}
                    </span>
                    <span className="material-symbols-outlined text-secondary-container text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                      {STEP_ICONS[idx % STEP_ICONS.length]}
                    </span>
                  </div>
                  <h3 className="font-headline-sm text-headline-sm text-primary mb-2 font-bold flex items-center gap-1">
                    {st.title}
                    {hasLink(st.link) && <span className="material-symbols-outlined text-base text-secondary-container group-hover:translate-x-0.5 transition-transform">arrow_forward</span>}
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface-variant">{st.description}</p>
                </>
              );
              const cls = 'group relative block rounded-lg bg-surface-container-low p-6 transition-all duration-300 hover:bg-surface-container hover:shadow-md';
              return hasLink(st.link) ? (
                <Link key={st.id || idx} href={st.link} className={cls}>{body}</Link>
              ) : (
                <div key={st.id || idx} className={cls}>{body}</div>
              );
            })}
          </div>

          {/* Feature Block & Cheerful Portrait Layout (12 Sütun) */}
          <div className="relative z-10 mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Schedule Tour Card (7 Cols) */}
            <div className="lg:col-span-7 flex flex-col justify-between rounded-lg bg-surface-container p-6 sm:p-8 relative overflow-hidden">
              <div className="flex items-start gap-4">
                <div className="flex items-center justify-center w-14 h-14 rounded-full bg-surface-container-lowest text-secondary-container shadow-sm flex-shrink-0">
                  <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                    calendar_month
                  </span>
                </div>
                <div>
                  <h3 className="font-headline-md text-headline-md text-primary font-bold">
                    {scheduleTourCard?.title}
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface-variant mt-2">
                    {scheduleTourCard?.description}
                  </p>
                </div>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href={scheduleTourCard?.buttonLink || '/iletisim#iletisim-formu'}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-secondary-container px-6 py-3 font-label-lg text-label-lg text-on-secondary shadow-md hover:bg-secondary transition-all transform hover:-translate-y-0.5"
                >
                  <span>{scheduleTourCard?.buttonText}</span>
                  <span className="material-symbols-outlined text-lg">arrow_forward</span>
                </Link>
                <span className="inline-flex items-center gap-1.5 font-label-sm text-label-sm text-on-surface-variant">
                  <span className="material-symbols-outlined text-tertiary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
                    check_circle
                  </span>
                  {scheduleTourCard?.hoursNote}
                </span>
              </div>
            </div>

            {/* Right Photo Portrait matching design card (5 Cols) */}
            <div className="lg:col-span-5 relative">
              <div className="relative w-full h-72 sm:h-80 rounded-lg overflow-hidden shadow-md">
                {scheduleTourCard?.image && (
                  <img className="w-full h-full object-cover object-top" alt={scheduleTourCard.imageAlt} src={scheduleTourCard.image} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-primary/30 via-transparent to-transparent"></div>
              </div>
              <div className="absolute -bottom-3 -left-3 rounded-full bg-surface-container-lowest px-4 py-2 shadow-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-tertiary text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>
                  nature_people
                </span>
                <span className="font-label-sm text-label-sm text-primary font-bold">
                  {scheduleTourCard?.photoBadge}
                </span>
              </div>
            </div>
          </div>

          {/* Alert / Notice Banner */}
          <div className="relative z-10 mt-8 rounded-lg bg-surface-container-low px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-secondary-container text-2xl flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>
                notifications_active
              </span>
              <p className="font-label-lg text-label-lg text-primary text-center sm:text-left font-medium">
                {notice?.text}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm flex-shrink-0 font-bold">
              {notice?.badge}
            </span>
          </div>

          {/* Sizi Arayalım Quick Contact Card */}
          <div className="relative z-10 mt-10 rounded-lg bg-surface-container-low p-6 sm:p-8" id="basvuru-formu">
            <div className="max-w-2xl mb-6">
              <h3 className="font-headline-md text-headline-md text-primary font-bold">{quickCall?.title}</h3>
              <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                {quickCall?.text}
              </p>
            </div>

            <form method="post" action="/api/crm" onSubmit={handleSubmit} className="relative grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <LeadHiddenFields formName="sizi_arayalim" />
              <div className="sm:col-span-4">
                <label className="sr-only" htmlFor="parentName">
                  Adınız
                </label>
                <input
                  className="w-full px-5 py-3.5 rounded-full bg-surface-container-lowest text-on-surface placeholder:text-outline font-body-md text-body-md shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                  id="parentName"
                  name="parentName"
                  autoComplete="name"
                  placeholder={quickCall?.namePlaceholder}
                  required
                  minLength={2}
                  maxLength={80}
                  type="text"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <label className="sr-only" htmlFor="parentPhone">
                  Telefon Numaranız
                </label>
                <input
                  className="w-full px-5 py-3.5 rounded-full bg-surface-container-lowest text-on-surface placeholder:text-outline font-body-md text-body-md shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                  id="parentPhone"
                  name="phone"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder={quickCall?.phonePlaceholder}
                  required
                  minLength={10}
                  maxLength={20}
                  type="tel"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <button
                  disabled={submitting}
                  className="w-full px-6 py-3.5 rounded-full bg-secondary-container text-on-secondary font-label-lg text-label-lg shadow-md hover:bg-secondary transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer font-bold"
                  type="submit"
                >
                  <span>{submitting ? 'Gönderiliyor...' : quickCall?.buttonText}</span>
                  <span className="material-symbols-outlined text-lg">send</span>
                </button>
              </div>
              <KvkkConsent
                id="kvkk-sizi-arayalim"
                checked={kvkkAccepted}
                onChange={setKvkkAccepted}
                text={(quickCall as { kvkkText?: string } | undefined)?.kvkkText}
                className="sm:col-span-12"
              />
            </form>

            {error && (
              <p role="alert" className="mt-4 text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">
                {error}
              </p>
            )}
          </div>
        </section>

        {/* SSS (Sık Sorulan Sorular) Bölümü */}
        {list(faq).length > 0 && (
          <section id="sss" className="mt-8 scroll-mt-24 rounded-lg bg-surface-container-lowest p-6 sm:p-8 shadow-sm">
            <h3 className="font-headline-md text-headline-md text-primary font-bold mb-6">
              {faqTitle}
            </h3>
            <div className="space-y-4">
              {list(faq).map((item, idx) => (
                <div key={item.id || idx} className="rounded-lg bg-surface-container-low p-4 sm:p-5">
                  <h4 className="font-headline-sm text-base text-primary font-bold mb-1">
                    {item.question}
                  </h4>
                  <p className="font-body-md text-sm text-on-surface-variant">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};
