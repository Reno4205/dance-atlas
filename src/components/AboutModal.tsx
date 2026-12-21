import React, { useEffect } from 'react';
import { BookOpenCheck, ExternalLink, Info, Scale, ShieldAlert, X } from 'lucide-react';
import type { AtlasData } from '../types/atlas';
import { useLanguage } from '../i18n/LanguageContext';

export interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: AtlasData;
}

const GITHUB_ISSUES_URL = 'https://github.com/reno-dance-atlas/dance-atlas/issues/new';

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose, data }) => {
  const { t } = useLanguage();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const evidenceTiers = [
    {
      label: t('evidence.documented'),
      desc: t('about.evidenceDocDesc'),
      badgeClass: 'border-emerald-400/35 bg-emerald-400/12 text-emerald-200',
    },
    {
      label: t('evidence.scholarly_framework'),
      desc: t('about.evidenceScholDesc'),
      badgeClass: 'border-amber-400/35 bg-amber-400/12 text-amber-200',
    },
    {
      label: t('evidence.comparative_note'),
      desc: t('about.evidenceCompDesc'),
      badgeClass: 'border-sky-400/35 bg-sky-400/12 text-sky-200',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('about.title')}
    >
      <div
        className="relative flex max-h-[calc(100dvh-24px)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-amber-400/25 bg-[#121622] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <Info className="h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <h2 className="font-editorial text-lg font-medium text-[#F4F1EA] sm:text-xl">
                {t('about.title')}
              </h2>
              <p className="text-[11px] tracking-wider text-white/45 uppercase">
                {t('about.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/60 transition-colors hover:bg-white/10 hover:text-[#F4F1EA]"
            aria-label={t('about.close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {/* Overview */}
          <p className="text-sm leading-relaxed text-[#D7DCE8]">{t('about.intro')}</p>

          {/* Live counts strip */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0D13]/75 px-4 py-3 text-center text-xs font-medium tracking-wide text-amber-200/90">
            {t('about.statsLine', {
              styles: data.styles.length,
              pioneers: data.pioneers.length,
              edges: data.edges.length,
              sources: data.sources.length,
            })}
          </div>

          {/* 3-Tier Evidence Standard */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/75 uppercase">
              <BookOpenCheck className="h-4 w-4 text-amber-300/90" />
              <h3>{t('about.evidenceHeading')}</h3>
            </div>
            <div className="space-y-2">
              {evidenceTiers.map((tier) => (
                <div
                  key={tier.label}
                  className="rounded-xl border border-white/8 bg-[#0B0D13]/55 p-3"
                >
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tier.badgeClass}`}
                  >
                    {tier.label}
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A8B0C2]">{tier.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Attribution & Takedown Policy */}
          <section className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-200 uppercase">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
              <h3>{t('about.attributionHeading')}</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#D7DCE8]/90">
              {t('about.attributionBody')}
            </p>
          </section>

          {/* Dual Open-Source License */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/75 uppercase">
              <Scale className="h-4 w-4 text-amber-300/90" />
              <h3>{t('about.licenseHeading')}</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-xs text-[#F4F1EA]">
                {t('about.licenseCode')}
              </span>
              <span className="inline-flex items-center rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1 font-mono text-xs text-amber-200">
                {t('about.licenseData')}
              </span>
            </div>
          </section>

          {/* GitHub Issues CTA */}
          <div className="pt-1">
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-[#F4F1EA] transition-colors hover:border-amber-300/40 hover:bg-white/[0.12]"
            >
              <span>{t('about.githubCta')}</span>
              <ExternalLink className="h-3.5 w-3.5 text-amber-200/90" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
