import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { SourceRef } from '../types/atlas';
import { useLanguage } from '../i18n/LanguageContext';
import type { UiKey } from '../i18n/ui';
import { getSafeExternalUrl } from '../utils/safeUrl';

const SOURCE_KIND_LABEL: Record<SourceRef['kind'], UiKey> = {
  book: 'sheet.sourceBook',
  documentary: 'sheet.sourceDocumentary',
  'oral-history': 'sheet.sourceOralHistory',
  article: 'sheet.sourceArticle',
};

export interface SourceListProps {
  sources: SourceRef[];
  variant?: 'compact' | 'card' | 'drawer';
}

export const SourceList: React.FC<SourceListProps> = ({ sources, variant = 'compact' }) => {
  const { t } = useLanguage();
  if (sources.length === 0) return null;

  if (variant === 'drawer') {
    return (
      <ul className="space-y-1.5">
        {sources.map((src) => {
          const safeUrl = getSafeExternalUrl(src.url);
          return (
            <li
              key={src.id}
              className="rounded-lg border border-white/7 bg-white/3 px-3 py-2 text-[11.5px] leading-[1.55]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-[#E0E4EE]">
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline decoration-white/25 underline-offset-2 hover:text-white"
                    >
                      {src.title}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    src.title
                  )}
                </span>
                <span className="shrink-0 rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-[#9AA4B8]">
                  {t(SOURCE_KIND_LABEL[src.kind])}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#8A94AA]">
                {src.author} ({src.year})
                {src.publisher ? ` · ${src.publisher}` : ''}
                {src.isbn ? ` · ISBN ${src.isbn}` : ''}
                {src.note ? ` · ${src.note}` : ''}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className={variant === 'card' ? 'grid gap-2.5 sm:grid-cols-2' : 'space-y-1.5'}>
      {sources.map((src) => {
        const safeUrl = getSafeExternalUrl(src.url);
        return (
          <div
            key={src.id}
            className={
              variant === 'card'
                ? 'flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#171B25]/60 px-3.5 py-2.5 text-xs'
                : 'rounded-lg border border-white/8 bg-white/[0.02] px-2.5 py-2 text-[11px]'
            }
          >
            <div className="min-w-0 space-y-0.5">
              <div className="font-medium text-[#EAE5DA]">{src.title}</div>
              <div
                className={
                  variant === 'card' ? 'text-white/50' : 'mt-0.5 text-[10px] text-museum-muted'
                }
              >
                {src.author} ({src.year})
                {src.publisher ? ` · ${src.publisher}` : ''}
                {src.isbn ? ` · ISBN ${src.isbn}` : ''}
              </div>
            </div>
            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-amber-300/80 hover:text-amber-200"
                aria-label={t('sheet.openSourceAria', { title: src.title })}
              >
                <ExternalLink className={variant === 'card' ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
};
