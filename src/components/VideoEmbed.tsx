import React, { useEffect, useState } from 'react';
import { ExternalLink, Play, Search, Video } from 'lucide-react';
import type { StyleVideoSet } from '../types/atlas';
import { useLanguage, type Lang } from '../i18n/LanguageContext';

export interface VideoEmbedProps {
  embedKey: string;
  videos: StyleVideoSet;
  fallbackCaption?: string;
  accentColor?: string;
  variant?: 'spotlight' | 'card';
  hideFooterSearchLinks?: boolean;
}

function pickInitialVideoSource(
  lang: Lang,
  hasBili: boolean,
  hasYt: boolean,
): 'bilibili' | 'youtube' {
  if (lang === 'en') {
    return hasYt ? 'youtube' : hasBili ? 'bilibili' : 'youtube';
  }
  return hasBili ? 'bilibili' : hasYt ? 'youtube' : 'bilibili';
}

export const VideoEmbed: React.FC<VideoEmbedProps> = ({
  embedKey,
  videos,
  fallbackCaption,
  accentColor = '#E8B04B',
  variant = 'spotlight',
  hideFooterSearchLinks = false,
}) => {
  const { lang, t } = useLanguage();
  const hasBili = Boolean(videos.bilibili?.bvid);
  const hasYt = Boolean(videos.youtube?.videoId);

  const [source, setSource] = useState<'bilibili' | 'youtube'>(() =>
    pickInitialVideoSource(lang, hasBili, hasYt),
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    setSource(pickInitialVideoSource(lang, hasBili, hasYt));
    setLoadedKey(null);
  }, [embedKey, hasBili, hasYt, lang]);

  const effectiveSource: 'bilibili' | 'youtube' =
    source === 'bilibili' && !hasBili && hasYt
      ? 'youtube'
      : source === 'youtube' && !hasYt && hasBili
        ? 'bilibili'
        : source;

  const currentKey = `${embedKey}:${effectiveSource}`;
  const isLoaded = loadedKey === currentKey;

  const activeBili = effectiveSource === 'bilibili' ? videos.bilibili : undefined;
  const activeYt = effectiveSource === 'youtube' ? videos.youtube : undefined;
  const hasActiveClip = Boolean(activeBili?.bvid || activeYt?.videoId);

  const biliSearchUrl = `https://search.bilibili.com/all?keyword=${encodeURIComponent(
    videos.searchQueryBili,
  )}`;
  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    videos.searchQueryYt,
  )}`;

  const biliDirectUrl = activeBili?.bvid
    ? `https://www.bilibili.com/video/${activeBili.bvid}${
        activeBili.startSec ? `?t=${Math.floor(activeBili.startSec)}` : ''
      }`
    : biliSearchUrl;
  const ytDirectUrl = activeYt?.videoId
    ? `https://www.youtube.com/watch?v=${activeYt.videoId}${
        activeYt.startSec ? `&t=${Math.floor(activeYt.startSec)}s` : ''
      }`
    : ytSearchUrl;

  const biliEmbedUrl = activeBili?.bvid
    ? `https://player.bilibili.com/player.html?bvid=${activeBili.bvid}&page=1&high_quality=1&danmaku=0&t=${
        activeBili.startSec ?? 0
      }`
    : '';
  const ytEmbedUrl = activeYt?.videoId
    ? `https://www.youtube-nocookie.com/embed/${activeYt.videoId}?start=${
        activeYt.startSec ?? 0
      }${activeYt.endSec ? `&end=${activeYt.endSec}` : ''}&rel=0`
    : '';

  const clipTitle = activeBili?.title ?? activeYt?.title ?? '';
  const clipStatus = activeBili?.status ?? activeYt?.status;
  const isCard = variant === 'card';

  return (
    <div
      className={
        isCard
          ? 'mt-auto space-y-2.5 pt-1'
          : 'rounded-xl border border-museum-border/80 bg-[#0d111b]/90 p-3 space-y-2.5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-white/10 bg-[#090c14] p-0.5">
          {hasBili ? (
            <button
              type="button"
              onClick={() => setSource('bilibili')}
              className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                effectiveSource === 'bilibili'
                  ? 'bg-[#00A1D6]/20 text-[#5CCBF2] border border-[#00A1D6]/40'
                  : 'text-white/55 hover:text-white/90 border border-transparent'
              }`}
            >
              {t('sheet.biliTab')}
            </button>
          ) : (
            <a
              href={biliSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium text-white/55 transition-colors hover:text-[#5CCBF2]"
            >
              <span>{t('sheet.biliMissingSearch')}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-65" />
            </a>
          )}
          {hasYt ? (
            <button
              type="button"
              onClick={() => setSource('youtube')}
              className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                effectiveSource === 'youtube'
                  ? 'bg-[#FF4E4E]/18 text-[#FF8A8A] border border-[#FF4E4E]/35'
                  : 'text-white/55 hover:text-white/90 border border-transparent'
              }`}
            >
              {t('sheet.ytTab')}
            </button>
          ) : (
            <a
              href={ytSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium text-white/55 transition-colors hover:text-[#FF8A8A]"
            >
              <span>{t('sheet.ytMissingSearch')}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-65" />
            </a>
          )}
        </div>

        {(hasBili || hasYt) && (
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] ${
              clipStatus === 'verified'
                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                : 'border-amber-400/30 bg-amber-500/10 text-amber-200/90'
            }`}
          >
            {clipStatus === 'verified'
              ? t('sheet.videoVerified')
              : isCard
                ? t('sheet.videoCandidateFull')
                : t('sheet.videoCandidate')}
          </span>
        )}
      </div>

      {/* Lazy click-to-load 16:9 embed */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#070a12]">
        {isLoaded && hasActiveClip ? (
          effectiveSource === 'bilibili' ? (
            <iframe
              key={biliEmbedUrl}
              src={biliEmbedUrl}
              title={clipTitle || 'Bilibili Video'}
              className="h-full w-full border-0"
              referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-presentation"
              allowFullScreen
              loading="lazy"
            />
          ) : (
            <iframe
              key={ytEmbedUrl}
              src={ytEmbedUrl}
              title={clipTitle || 'YouTube Video'}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
            />
          )
        ) : hasActiveClip ? (
          <button
            type="button"
            onClick={() => setLoadedKey(currentKey)}
            className="group relative flex h-full w-full flex-col items-center justify-center gap-2.5 px-4 text-center transition-colors hover:bg-white/[0.03] cursor-pointer"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                background: `radial-gradient(circle at 50% 45%, ${accentColor}44, transparent 68%)`,
              }}
            />
            <span className="relative flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/45 bg-amber-500/15 text-amber-200 shadow-lg transition-transform group-hover:scale-105">
              <Play className="h-5 w-5 fill-current ml-0.5" />
            </span>
            <div className="relative space-y-1 max-w-[92%]">
              <p className="text-xs font-medium text-[#F4F1EA] line-clamp-2">
                {clipTitle || t('sheet.clickLoadRefVideo')}
              </p>
              <p className="text-[10.5px] text-white/55">
                {t(isCard ? 'sheet.clickLoadPlayerShort' : 'sheet.clickLoadPlayer', {
                  platform:
                    effectiveSource === 'bilibili' ? t('sheet.biliTab') : t('sheet.ytTab'),
                })}
              </p>
            </div>
          </button>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 px-4 text-center">
            <Video className="h-6 w-6 text-white/35" />
            <p className="text-xs text-white/60 leading-relaxed">
              {t(isCard ? 'sheet.noDirectVideoShort' : 'sheet.noDirectVideo')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <a
                href={biliSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-[#F4F1EA] transition-colors hover:bg-white/10"
              >
                {t('sheet.searchBili')} <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href={ytSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-[#F4F1EA] transition-colors hover:bg-white/10"
              >
                {t('sheet.searchYt')} <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}
      </div>

      {!isCard && (videos.caption || fallbackCaption) && (
        <p className="text-[11px] leading-relaxed text-museum-muted/90">
          {videos.caption ?? fallbackCaption}
        </p>
      )}

      {!hideFooterSearchLinks && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-white/55">
          {hasBili ? (
            <a
              href={biliDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 hover:border-[#00A1D6]/40 hover:text-[#5CCBF2] transition-colors"
            >
              <span>{t('sheet.openOnBili')}</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>
          ) : (
            <a
              href={biliSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#5CCBF2] transition-colors"
            >
              <span>{t('sheet.searchBiliLink')}</span>
              <Search className="h-3 w-3 opacity-70" />
            </a>
          )}
          {hasYt ? (
            <a
              href={ytDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 hover:border-[#FF4E4E]/35 hover:text-[#FF8A8A] transition-colors"
            >
              <span>{t('sheet.openOnYt')}</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>
          ) : (
            <a
              href={ytSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#FF8A8A] transition-colors"
            >
              <span>{t('sheet.searchYtLink')}</span>
              <Search className="h-3 w-3 opacity-70" />
            </a>
          )}
        </div>
      )}
    </div>
  );
};
