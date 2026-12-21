import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Layers,
  MapPin,
  Music,
  Play,
  Square,
  User,
  Video,
  X,
} from 'lucide-react';
import type {
  AtlasData,
  Edge,
  EdgeKind,
  EvidenceLevel,
  MusicBar,
  PioneerCategory,
  PioneerProfile,
  SourceRef,
  StyleNode,
  StyleVideoSet,
} from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';
import { useLanguage, type Lang } from '../i18n/LanguageContext';
import type { UiKey } from '../i18n/ui';
import { formatCompactYear } from '../utils/yearDisplay';
import { getSafeExternalUrl } from '../utils/safeUrl';
import type { DetailSheetMode } from './GlobeRadialConstellation';

export interface GlobeSpotlightPanelProps {
  data: AtlasData;
  styleId: string | null;
  mode: Exclude<DetailSheetMode, null>; // 'video' | 'encyclopedia'
  onSwitchMode: (mode: Exclude<DetailSheetMode, null>) => void;
  onClose: () => void;
  onFocusCity: (clusterId: string) => void;
  onFocusStyle: (styleId: string) => void;
  onFocusMusic: (musicId: string) => void;
  onFocusPioneer: (pioneerId: string) => void;
  onFocusMove: (moveId: string) => void;
  onOpenMoveLab: (moveId: string) => void;
  groovePlayer: GroovePlayerState;
}

const EDGE_KIND_STYLE: Record<
  EdgeKind,
  { color: string; bg: string; border: string }
> = {
  lineage: {
    color: '#F4F1EA',
    bg: 'rgba(244, 241, 234, 0.08)',
    border: 'rgba(244, 241, 234, 0.24)',
  },
  influence: {
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.12)',
    border: 'rgba(96, 165, 250, 0.30)',
  },
  move_dna: {
    color: '#C084FC',
    bg: 'rgba(192, 132, 252, 0.12)',
    border: 'rgba(192, 132, 252, 0.30)',
  },
  venue_overlap: {
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.12)',
    border: 'rgba(52, 211, 153, 0.30)',
  },
  contrast: {
    color: '#FB923C',
    bg: 'rgba(251, 146, 60, 0.12)',
    border: 'rgba(251, 146, 60, 0.32)',
  },
  terminology: {
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.10)',
    border: 'rgba(148, 163, 184, 0.25)',
  },
};

const EDGE_LABEL_KEY: Record<EdgeKind, 'edge.lineageShort' | 'edge.influenceShort' | 'edge.move_dnaShort' | 'edge.venue_overlapShort' | 'edge.contrastShort' | 'edge.terminologyShort'> = {
  lineage: 'edge.lineageShort',
  influence: 'edge.influenceShort',
  move_dna: 'edge.move_dnaShort',
  venue_overlap: 'edge.venue_overlapShort',
  contrast: 'edge.contrastShort',
  terminology: 'edge.terminologyShort',
};

const PIONEER_CAT_META: Record<PioneerCategory, { labelKey: UiKey; className: string }> = {
  dancer: {
    labelKey: 'pioneer.catDancer',
    className: 'border-amber-300/35 bg-amber-500/12 text-amber-200',
  },
  musician: {
    labelKey: 'pioneer.catMusician',
    className: 'border-emerald-300/35 bg-emerald-500/12 text-emerald-200',
  },
  dj: {
    labelKey: 'pioneer.catDj',
    className: 'border-sky-300/35 bg-sky-500/12 text-sky-200',
  },
  architect: {
    labelKey: 'pioneer.catArchitect',
    className: 'border-purple-300/35 bg-purple-500/12 text-purple-200',
  },
};

const EVIDENCE_BADGE_STYLE: Record<
  EvidenceLevel,
  { labelKey: UiKey; className: string }
> = {
  documented: {
    labelKey: 'evidence.documented',
    className: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200/85',
  },
  scholarly_framework: {
    labelKey: 'evidence.scholarly_framework',
    className: 'border-indigo-400/35 bg-indigo-500/14 text-indigo-200',
  },
  comparative_note: {
    labelKey: 'evidence.comparative_note',
    className: 'border-cyan-400/35 bg-cyan-500/12 text-cyan-200',
  },
};

function pickDefaultVideoSource(
  lang: Lang,
  hasBili: boolean,
  hasYt: boolean,
): 'bilibili' | 'youtube' {
  if (lang === 'en') return hasYt ? 'youtube' : hasBili ? 'bilibili' : 'youtube';
  return hasBili ? 'bilibili' : hasYt ? 'youtube' : 'bilibili';
}

function formatCoord(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lng).toFixed(2)}°${lngDir}`;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return name.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SpotlightVideoCard({
  styleId,
  videos,
  fallbackCaption,
}: {
  styleId: string;
  videos: StyleVideoSet;
  fallbackCaption?: string;
}) {
  const { lang, t } = useLanguage();
  const hasBili = Boolean(videos.bilibili?.bvid);
  const hasYt = Boolean(videos.youtube?.videoId);

  const [source, setSource] = useState<'bilibili' | 'youtube'>(() =>
    pickDefaultVideoSource(lang, hasBili, hasYt),
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    setSource(pickDefaultVideoSource(lang, hasBili, hasYt));
    setLoadedKey(null);
  }, [styleId, hasBili, hasYt, lang]);

  const effectiveSource: 'bilibili' | 'youtube' =
    source === 'bilibili' && !hasBili && hasYt
      ? 'youtube'
      : source === 'youtube' && !hasYt && hasBili
        ? 'bilibili'
        : source;

  const currentKey = `${styleId}:${effectiveSource}`;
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
      }&rel=0`
    : '';

  const clipTitle = activeBili?.title ?? activeYt?.title ?? '';
  const clipStatus = activeBili?.status ?? activeYt?.status;

  return (
    <div className="rounded-xl border border-museum-border/80 bg-[#0d111b]/90 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-museum-border bg-[#090c14] p-0.5">
          {hasBili ? (
            <button
              type="button"
              onClick={() => setSource('bilibili')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                effectiveSource === 'bilibili'
                  ? 'bg-[#00A1D6]/20 text-[#5CCBF2] border border-[#00A1D6]/40'
                  : 'text-museum-muted hover:text-museum-ink border border-transparent'
              }`}
            >
              {t('sheet.biliTab')}
            </button>
          ) : (
            <a
              href={biliSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium rounded-md text-museum-muted/85 hover:text-[#5CCBF2] transition-colors"
            >
              <span>{t('sheet.biliMissingSearch')}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-65" />
            </a>
          )}
          {hasYt ? (
            <button
              type="button"
              onClick={() => setSource('youtube')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                effectiveSource === 'youtube'
                  ? 'bg-[#FF4E4E]/18 text-[#FF8A8A] border border-[#FF4E4E]/35'
                  : 'text-museum-muted hover:text-museum-ink border border-transparent'
              }`}
            >
              {t('sheet.ytTab')}
            </button>
          ) : (
            <a
              href={ytSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium rounded-md text-museum-muted/85 hover:text-[#FF8A8A] transition-colors"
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
            {clipStatus === 'verified' ? t('sheet.videoVerified') : t('sheet.videoCandidate')}
          </span>
        )}
      </div>

      {/* Lazy click-to-load 16:9 embed */}
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-museum-border/70 bg-[#070a12]">
        {isLoaded && hasActiveClip ? (
          effectiveSource === 'bilibili' ? (
            <iframe
              key={biliEmbedUrl}
              src={biliEmbedUrl}
              title={clipTitle || 'Bilibili Video'}
              className="h-full w-full"
              referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-presentation"
              allowFullScreen
            />
          ) : (
            <iframe
              key={ytEmbedUrl}
              src={ytEmbedUrl}
              title={clipTitle || 'YouTube Video'}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          )
        ) : hasActiveClip ? (
          <button
            type="button"
            onClick={() => setLoadedKey(currentKey)}
            className="group flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[radial-gradient(circle_at_center,rgba(232,176,75,0.12),transparent_70%)] px-4 text-center transition-colors hover:bg-[#0d1424] cursor-pointer"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/45 bg-amber-500/15 text-amber-200 shadow-lg transition-transform group-hover:scale-105">
              <Play className="h-5 w-5 fill-current ml-0.5" />
            </span>
            <div className="space-y-1 max-w-[90%]">
              <p className="text-xs font-medium text-museum-ink line-clamp-2">
                {clipTitle || t('sheet.clickLoadRefVideo')}
              </p>
              <p className="text-[10.5px] text-museum-muted">
                {t('sheet.clickLoadPlayer', {
                  platform: effectiveSource === 'bilibili' ? t('sheet.biliTab') : t('sheet.ytTab'),
                })}
              </p>
            </div>
          </button>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <Video className="h-6 w-6 text-museum-muted/60" />
            <p className="text-xs text-museum-muted leading-relaxed">
              {t('sheet.noDirectVideo')}
            </p>
          </div>
        )}
      </div>

      {(videos.caption || fallbackCaption) && (
        <p className="text-[11px] leading-relaxed text-museum-muted/90">
          {videos.caption ?? fallbackCaption}
        </p>
      )}

      {/* Direct & search fallback buttons */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {hasActiveClip && (
          <a
            href={effectiveSource === 'bilibili' ? biliDirectUrl : ytDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-museum-border bg-museum-surface/80 px-2.5 py-1 text-[11px] text-museum-ink hover:border-amber-400/40 hover:text-amber-200 transition-colors"
          >
            <span>
              {effectiveSource === 'bilibili' ? t('sheet.openOnBili') : t('sheet.openOnYt')}
            </span>
            <ExternalLink className="h-3 w-3 opacity-75" />
          </a>
        )}
        <a
          href={biliSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-museum-border/70 bg-transparent px-2 py-1 text-[10.5px] text-museum-muted hover:text-museum-ink hover:border-museum-border transition-colors"
        >
          <span>{t('sheet.searchBili')}</span>
          <ExternalLink className="h-2.5 w-2.5 opacity-60" />
        </a>
        <a
          href={ytSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-museum-border/70 bg-transparent px-2 py-1 text-[10.5px] text-museum-muted hover:text-museum-ink hover:border-museum-border transition-colors"
        >
          <span>{t('sheet.searchYt')}</span>
          <ExternalLink className="h-2.5 w-2.5 opacity-60" />
        </a>
      </div>
    </div>
  );
}

export const GlobeSpotlightPanel: React.FC<GlobeSpotlightPanelProps> = ({
  data,
  styleId,
  mode,
  onSwitchMode,
  onClose,
  onFocusCity,
  onFocusStyle,
  onFocusMusic,
  onFocusPioneer,
  onFocusMove,
  onOpenMoveLab,
  groovePlayer,
}) => {
  const { isEn, t } = useLanguage();
  const [showDeepDive, setShowDeepDive] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(() => new Set());
  const pioneerScrollRef = useRef<HTMLDivElement | null>(null);

  const familyById = useMemo(
    () => new Map(data.families.map((f) => [f.id, f])),
    [data.families],
  );
  const styleById = useMemo(
    () => new Map(data.styles.map((s) => [s.id, s])),
    [data.styles],
  );
  const musicById = useMemo(
    () => new Map(data.music.map((m) => [m.id, m])),
    [data.music],
  );
  const sourceById = useMemo(
    () => new Map((data.sources ?? []).map((s) => [s.id, s])),
    [data.sources],
  );

  const activeStyle = useMemo<StyleNode | null>(() => {
    if (!styleId) return null;
    return styleById.get(styleId) ?? null;
  }, [styleId, styleById]);

  const clusterStyles = useMemo<StyleNode[]>(() => {
    const targetCluster = activeStyle?.geo?.clusterId;
    if (!targetCluster) return [];
    return data.styles
      .filter((s) => s.geo?.clusterId === targetCluster)
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
  }, [data.styles, activeStyle?.geo?.clusterId]);

  useEffect(() => {
    setShowDeepDive(false);
    pioneerScrollRef.current?.scrollTo({ left: 0 });
  }, [activeStyle?.id]);

  // Escape closes the detail sheet cleanly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const matchedPioneers = useMemo<PioneerProfile[]>(() => {
    if (!activeStyle) return [];
    const list = data.pioneers ?? [];
    if (list.length === 0) return [];
    const idSet = new Set(activeStyle.pioneerIds ?? []);
    return list.filter((p) => idSet.has(p.id) || (p.styleIds ?? []).includes(activeStyle.id));
  }, [activeStyle, data.pioneers]);

  const linkedMusicBars = useMemo<MusicBar[]>(() => {
    if (!activeStyle) return [];
    return (activeStyle.musicIds ?? [])
      .map((id) => musicById.get(id))
      .filter((m): m is MusicBar => Boolean(m));
  }, [activeStyle, musicById]);

  const resolvedVideos = useMemo<{ set: StyleVideoSet; caption?: string } | null>(() => {
    if (!activeStyle) return null;
    if (activeStyle.videos) {
      return { set: activeStyle.videos, caption: activeStyle.videos.caption };
    }
    for (const move of data.moves ?? []) {
      const comp = (move.comparisons ?? []).find((c) => c.styleId === activeStyle.id);
      if (comp?.videos) {
        return {
          set: {
            bilibili: comp.videos.bilibili,
            youtube: comp.videos.youtube,
            searchQueryBili: comp.videos.searchQueryBili,
            searchQueryYt: comp.videos.searchQueryYt,
          },
          caption: t('sheet.videoFromMove', { title: move.title, cue: comp.accentCue }),
        };
      }
    }
    return {
      set: {
        searchQueryBili: `${activeStyle.title} ${activeStyle.geo?.city ?? ''} dance`,
        searchQueryYt: `${activeStyle.title} ${activeStyle.geo?.city ?? ''} dance history`,
      },
      caption: t('sheet.videoSearchHint'),
    };
  }, [activeStyle, data.moves, t]);

  const connections = useMemo(() => {
    if (!activeStyle) return [];
    const items: Array<{ edge: Edge; direction: 'out' | 'in'; other: StyleNode; crossCity: boolean }> =
      [];
    for (const edge of data.edges ?? []) {
      if (edge.source === activeStyle.id) {
        const other = styleById.get(edge.target);
        if (other) {
          items.push({
            edge,
            direction: 'out',
            other,
            crossCity: Boolean(
              activeStyle.geo?.clusterId &&
                other.geo?.clusterId &&
                activeStyle.geo.clusterId !== other.geo.clusterId,
            ),
          });
        }
      } else if (edge.target === activeStyle.id) {
        const other = styleById.get(edge.source);
        if (other) {
          items.push({
            edge,
            direction: 'in',
            other,
            crossCity: Boolean(
              activeStyle.geo?.clusterId &&
                other.geo?.clusterId &&
                activeStyle.geo.clusterId !== other.geo.clusterId,
            ),
          });
        }
      }
    }
    return items.sort((a, b) => Number(b.crossCity) - Number(a.crossCity));
  }, [activeStyle, data.edges, styleById]);

  const relatedMoves = useMemo(() => {
    if (!activeStyle) return [];
    return (data.moves ?? []).filter(
      (m) =>
        (m.styleIds ?? []).includes(activeStyle.id) ||
        (m.comparisons ?? []).some((c) => c.styleId === activeStyle.id),
    );
  }, [activeStyle, data.moves]);

  const matchedSources = useMemo<SourceRef[]>(() => {
    if (!activeStyle?.sourceIds) return [];
    return activeStyle.sourceIds
      .map((id) => sourceById.get(id))
      .filter((s): s is SourceRef => Boolean(s));
  }, [activeStyle?.sourceIds, sourceById]);

  if (!activeStyle) return null;

  const family = familyById.get(activeStyle.family);
  const accentColor = family?.color ?? '#E8B04B';
  const clusterId = activeStyle.geo?.clusterId;

  // ==================== MODE 1: VIDEO THEATER MODAL ====================
  if (mode === 'video') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label={t('sheet.videoTheaterAria', { title: activeStyle.title })}
      >
        <div
          className="pointer-events-auto flex max-h-[calc(100dvh-120px)] w-full max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-white/16 bg-[#0b0f1a]/96 text-museum-ink shadow-[0_28px_80px_rgba(0,0,0,0.82),0_0_1px_rgba(232,176,75,0.45)] backdrop-blur-xl md:max-h-[88vh] md:max-w-[540px]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top accent bar */}
          <div
            className="h-[2px] w-full shrink-0"
            style={{
              background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
            }}
          />

          {/* Header */}
          <div className="shrink-0 flex items-start justify-between gap-2.5 border-b border-white/10 px-3.5 py-3 md:gap-3 md:px-4 md:py-3.5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {clusterId ? (
                  <button
                    type="button"
                    onClick={() => onFocusCity(clusterId)}
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-medium text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-500/18 cursor-pointer"
                  >
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate max-w-[140px]">
                      {activeStyle.geo?.city ?? t('constellation.unknownCity')}
                    </span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-200/85">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{activeStyle.geo?.city ?? t('constellation.unknownCity')}</span>
                  </span>
                )}
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    color: accentColor,
                    borderColor: `${accentColor}55`,
                    backgroundColor: `${accentColor}16`,
                  }}
                >
                  {family?.name ?? activeStyle.family}
                </span>
                <span className="font-mono text-[10.5px] text-museum-muted">
                  {activeStyle.yearLabel || formatCompactYear(activeStyle, isEn)}
                </span>
              </div>
              <h2 className="font-editorial text-lg md:text-xl font-semibold tracking-tight text-museum-ink leading-tight">
                {activeStyle.title}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSwitchMode('encyclopedia')}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[10.5px] font-medium text-museum-ink transition-colors hover:border-white/35 hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="h-3 w-3 text-slate-300" />
                <span className="hidden sm:inline">{t('sheet.switchToEntry')}</span>
                <span className="sm:hidden">{t('sheet.encyclopedia')}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('sheet.closeVideoTheater')}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/5 text-museum-muted transition-colors hover:border-white/30 hover:text-museum-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 md:px-4 md:py-4 space-y-4">
            {resolvedVideos && (
              <SpotlightVideoCard
                styleId={activeStyle.id}
                videos={resolvedVideos.set}
                fallbackCaption={resolvedVideos.caption}
              />
            )}

            {/* Clickable Linked Tags */}
            {(linkedMusicBars.length > 0 ||
              matchedPioneers.length > 0 ||
              relatedMoves.length > 0) && (
              <div className="space-y-2 border-t border-white/10 pt-3">
                <p className="text-[10.5px] font-medium text-museum-muted">
                  {t('sheet.reverseFocusHint')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {matchedPioneers.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onFocusPioneer(p.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-100 transition-colors hover:border-amber-300/65 hover:bg-amber-500/20 cursor-pointer"
                    >
                      <User className="h-3 w-3 text-amber-300" />
                      <span>{p.cnName || p.name}</span>
                    </button>
                  ))}
                  {linkedMusicBars.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onFocusMusic(m.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-100 transition-colors hover:border-emerald-300/65 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      <Music className="h-3 w-3 text-emerald-300" />
                      <span>{m.title}</span>
                    </button>
                  ))}
                  {relatedMoves.map((move) => (
                    <button
                      key={move.id}
                      type="button"
                      onClick={() => onFocusMove(move.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-purple-400/35 bg-purple-500/12 px-2.5 py-1 text-[11px] text-purple-100 transition-colors hover:border-purple-300/70 hover:bg-purple-500/22 cursor-pointer"
                    >
                      <Layers className="h-3 w-3 text-purple-300" />
                      <span>{move.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== MODE 2: ENCYCLOPEDIA SHEET ====================
  return (
    <aside
      key={activeStyle.id}
      aria-label={t('sheet.encyclopediaAria')}
      className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex max-h-[calc(100dvh-120px)] max-w-full flex-col overflow-hidden rounded-t-2xl border border-white/14 bg-[#0b0f1a]/95 text-museum-ink shadow-[0_24px_70px_rgba(0,0,0,0.75),0_0_1px_rgba(232,176,75,0.4)] backdrop-blur-xl md:inset-x-auto md:right-3 md:top-3 md:bottom-36 md:max-h-none md:w-[396px] md:rounded-2xl"
    >
      {/* Top gradient accent hairline */}
      <div
        className="h-[2px] w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
        }}
      />

      {/* 1. Location & Mode Header */}
      <div className="shrink-0 border-b border-white/10 px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {clusterId ? (
                <button
                  type="button"
                  onClick={() => onFocusCity(clusterId)}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-500/10 px-2 py-0.5 text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-500/18 cursor-pointer"
                >
                  <MapPin className="h-3 w-3 shrink-0 text-amber-300" />
                  <span className="font-semibold tracking-wide">
                    {activeStyle.geo?.city ?? t('constellation.unknownCity')}
                  </span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-200/90">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span className="font-semibold tracking-wide">
                    {activeStyle.geo?.city ?? t('constellation.unknownCity')}
                  </span>
                </span>
              )}
              {activeStyle.geo?.country && (
                <span className="text-museum-muted">· {activeStyle.geo.country}</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-museum-muted">
              {activeStyle.geo?.venue && (
                <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-museum-ink/85">
                  {activeStyle.geo.venue}
                </span>
              )}
              {activeStyle.geo && (
                <span className="font-mono tracking-tight text-museum-muted/85">
                  {formatCoord(activeStyle.geo.lat, activeStyle.geo.lng)}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSwitchMode('video')}
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/12 px-2.5 py-1.5 text-[10.5px] font-medium text-amber-200 transition-colors hover:border-amber-300/70 hover:bg-amber-500/22 cursor-pointer whitespace-nowrap"
            >
              <Video className="h-3 w-3" />
              <span className="hidden sm:inline">{t('sheet.switchToVideo')}</span>
              <span className="sm:hidden">{t('sheet.videoTheater')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('sheet.closeEntry')}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-museum-muted transition-colors hover:border-white/25 hover:text-museum-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 2. Cluster Style Switcher */}
        {clusterStyles.length > 1 && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-museum-muted">
              <span>{t('sheet.sameCitySwitch')}</span>
              <span>{t('sheet.itemsCount', { count: clusterStyles.length })}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {clusterStyles.map((st) => {
                const isCurrent = st.id === activeStyle.id;
                const stColor = familyById.get(st.family)?.color ?? '#E8B04B';
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onFocusStyle(st.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] leading-tight transition-all cursor-pointer ${
                      isCurrent
                        ? 'text-museum-ink shadow-sm font-semibold'
                        : 'border-white/10 bg-white/[0.03] text-museum-muted hover:text-museum-ink hover:bg-white/[0.08] hover:border-white/25'
                    }`}
                    style={
                      isCurrent
                        ? {
                            borderColor: `${stColor}cc`,
                            backgroundColor: `${stColor}22`,
                            boxShadow: `0 0 14px ${stColor}40`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
                      style={{ backgroundColor: stColor }}
                    />
                    <span className="font-mono text-[10px] opacity-85 mr-1">
                      {formatCompactYear(st, isEn)}
                    </span>
                    <span>{st.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* 3. Hero Style Card */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium"
              style={{
                color: accentColor,
                borderColor: `${accentColor}55`,
                backgroundColor: `${accentColor}16`,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              {family?.name ?? activeStyle.family}
            </span>
            <span className="rounded-full border border-white/12 bg-white/5 px-2 py-0.5 font-mono text-[10.5px] text-museum-ink/90">
              {activeStyle.yearLabel || formatCompactYear(activeStyle, isEn)}
            </span>
          </div>

          <div>
            <h2 className="font-editorial text-2xl font-semibold tracking-tight text-museum-ink leading-tight">
              {activeStyle.title}
            </h2>
            {activeStyle.subtitle && (
              <p className="mt-0.5 text-xs text-museum-muted">{activeStyle.subtitle}</p>
            )}
          </div>

          <p className="text-[13px] leading-relaxed text-museum-ink/90">
            {activeStyle.summary}
          </p>

          {activeStyle.deepDive && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowDeepDive((prev) => !prev)}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-museum-ink/90 hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <span>{t('sheet.deepDive')}</span>
                {showDeepDive ? (
                  <ChevronUp className="h-3.5 w-3.5 text-museum-muted" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-museum-muted" />
                )}
              </button>
              {showDeepDive && (
                <div className="border-t border-white/8 px-3 py-2.5 text-[12px] leading-relaxed text-museum-muted whitespace-pre-line">
                  {activeStyle.deepDive}
                </div>
              )}
            </div>
          )}

          {activeStyle.controversy && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 flex gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold text-amber-200">{t('sheet.controversy')}</p>
                <p className="text-[11.5px] leading-relaxed text-amber-100/85">
                  {activeStyle.controversy}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* 4. Pioneers (Horizontal Snap-Scroll Carousel -> reverse focus globe) */}
        {(matchedPioneers.length > 0 || (activeStyle.pioneers?.length ?? 0) > 0) && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 text-xs font-semibold tracking-wide text-museum-ink/90">
                <User className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="truncate">{t('sheet.pioneers')}</span>
                {matchedPioneers.length > 1 && (
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-normal tracking-normal text-museum-muted">
                    {t('pioneer.countScroll', { count: matchedPioneers.length })}
                  </span>
                )}
              </div>
              {matchedPioneers.length > 1 && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={t('pioneer.prevAria')}
                    onClick={() =>
                      pioneerScrollRef.current?.scrollBy({ left: -274, behavior: 'smooth' })
                    }
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-white/14 bg-white/[0.05] text-museum-muted transition-colors hover:border-amber-300/50 hover:bg-amber-500/12 hover:text-amber-100 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('pioneer.nextAria')}
                    onClick={() =>
                      pioneerScrollRef.current?.scrollBy({ left: 274, behavior: 'smooth' })
                    }
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-white/14 bg-white/[0.05] text-museum-muted transition-colors hover:border-amber-300/50 hover:bg-amber-500/12 hover:text-amber-100 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {matchedPioneers.length > 0 ? (
              <div
                ref={pioneerScrollRef}
                className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1.5 [scrollbar-width:thin]"
              >
                {matchedPioneers.map((p) => {
                  const hasPhoto = Boolean(p.photo && !failedPhotos.has(p.photo));
                  const catMeta = p.category ? PIONEER_CAT_META[p.category] : null;
                  const crossCount = p.styleIds?.length ?? 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onFocusPioneer(p.id)}
                      title={
                        hasPhoto && p.photoCredit
                          ? `${t('constellation.photoCreditPrefix')}${p.photoCredit}`
                          : p.name
                      }
                      className={`group ${
                        matchedPioneers.length === 1 ? 'w-full' : 'w-[258px] shrink-0 snap-start'
                      } rounded-xl border border-white/10 bg-[#121726]/85 p-3 text-left flex flex-col gap-2 transition-all hover:border-amber-300/50 hover:bg-[#171f33]/95 hover:shadow-[0_0_18px_rgba(251,191,36,0.12)] cursor-pointer`}
                    >
                      <div className="flex items-start gap-2.5">
                        {hasPhoto ? (
                          <img
                            src={p.photo}
                            alt={p.cnName ? `${p.name} (${p.cnName})` : p.name}
                            title={
                              p.photoCredit
                                ? `${t('constellation.photoCreditPrefix')}${p.photoCredit}`
                                : p.name
                            }
                            loading="lazy"
                            onError={() => {
                              setFailedPhotos((prev) => {
                                const next = new Set(prev);
                                next.add(p.photo!);
                                return next;
                              });
                            }}
                            className="h-11 w-11 shrink-0 rounded-xl border border-amber-300/35 object-cover object-top shadow-md"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-amber-700/20 font-editorial text-xs font-semibold text-amber-200 shadow-inner">
                            {getInitials(p.name)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold leading-tight text-museum-ink group-hover:text-amber-100">
                                {p.name}
                              </p>
                              {p.cnName && !isEn && (
                                <p className="truncate text-[11px] leading-tight text-amber-200/85 mt-0.5">
                                  {p.cnName}
                                </p>
                              )}
                            </div>
                            <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-200/45 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-200" />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {catMeta && (
                              <span
                                className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium leading-none ${catMeta.className}`}
                              >
                                {t(catMeta.labelKey)}
                              </span>
                            )}
                            {crossCount > 1 && (
                              <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] font-medium leading-none text-emerald-200">
                                {t('pioneer.crossStyles', { count: crossCount })}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 truncate text-[10px] font-mono text-museum-muted">
                            {p.era}
                          </p>
                        </div>
                      </div>
                      <p className="line-clamp-3 text-[11.5px] leading-relaxed text-museum-ink/82">
                        {p.bio}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {activeStyle.pioneers?.map((name) => (
                  <span
                    key={name}
                    className="rounded-full border border-amber-300/25 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-100"
                  >
                    {name}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 5. 现场视频 · Video Player */}
        {resolvedVideos && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-museum-ink/90">
              <div className="flex items-center gap-1.5">
                <Video className="h-3.5 w-3.5 text-sky-300" />
                <span>{t('sheet.videoTitle')}</span>
              </div>
              <button
                type="button"
                onClick={() => onSwitchMode('video')}
                className="text-[10.5px] font-normal text-amber-200/85 hover:text-amber-200 hover:underline cursor-pointer"
              >
                {t('sheet.theaterMode')}
              </button>
            </div>
            <SpotlightVideoCard
              styleId={activeStyle.id}
              videos={resolvedVideos.set}
              fallbackCaption={resolvedVideos.caption}
            />
          </section>
        )}

        {/* 6. Music DNA & Groove Preview (Clickable -> reverse focus globe) */}
        {linkedMusicBars.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-museum-ink/90">
              <Music className="h-3.5 w-3.5 text-emerald-300" />
              <span>{t('sheet.groovePreview')}</span>
            </div>
            <div className="space-y-2">
              {linkedMusicBars.map((bar) => {
                const presetId = bar.groovePreset;
                const meta = presetId ? GROOVE_PRESETS[presetId] : null;
                const isActive =
                  Boolean(presetId) &&
                  groovePlayer.isPlaying &&
                  groovePlayer.activePreset === presetId;
                return (
                  <div
                    key={bar.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition-all ${
                      isActive
                        ? 'border-emerald-400/50 bg-emerald-500/12 shadow-[0_0_18px_rgba(52,211,153,0.16)]'
                        : 'border-white/10 bg-white/[0.03] hover:border-emerald-300/40 hover:bg-white/[0.06]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onFocusMusic(bar.id)}
                      className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer"
                    >
                      <p className="text-xs font-medium text-museum-ink truncate">
                        {meta ? (isEn ? meta.enName : meta.name) : bar.title}
                      </p>
                      <p className="text-[10.5px] text-museum-muted truncate">
                        {bar.title} · {bar.bpmRange[0]}–{bar.bpmRange[1]} BPM · {bar.rhythmSignature}
                      </p>
                    </button>
                    {presetId && meta && (
                      <button
                        type="button"
                        onClick={() => groovePlayer.toggle(presetId, meta.defaultBpm)}
                        aria-label={
                          isActive
                            ? t('sheet.stopBeatTitle')
                            : t('sheet.previewBeatTitle', { name: isEn ? meta.enName : meta.name })
                        }
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                          isActive
                            ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-200'
                            : 'border-white/15 bg-white/5 text-museum-ink hover:border-emerald-300/50'
                        }`}
                      >
                        {isActive ? (
                          <Square className="h-3 w-3 fill-current" />
                        ) : (
                          <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 7. Cross-city Connections */}
        {connections.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-museum-ink/90">
              <span>{t('sheet.crossCityConnections')}</span>
              <span className="text-[10.5px] font-normal text-museum-muted">
                {t('sheet.linesCount', { count: connections.length })}
              </span>
            </div>
            <div className="space-y-2">
              {connections.slice(0, 12).map(({ edge, direction, other, crossCity }) => {
                const styleMeta = EDGE_KIND_STYLE[edge.kind] ?? EDGE_KIND_STYLE.influence;
                const labelKey = EDGE_LABEL_KEY[edge.kind] ?? EDGE_LABEL_KEY.influence;
                const evidenceMeta = EVIDENCE_BADGE_STYLE[edge.evidenceLevel] ?? EVIDENCE_BADGE_STYLE.documented;
                return (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onFocusStyle(other.id)}
                    className="group w-full rounded-xl border border-white/10 bg-white/[0.025] p-2.5 text-left transition-all hover:border-amber-300/35 hover:bg-white/[0.06] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium"
                          style={{
                            color: styleMeta.color,
                            backgroundColor: styleMeta.bg,
                            borderColor: styleMeta.border,
                          }}
                        >
                          {t(labelKey)}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium ${evidenceMeta.className}`}
                        >
                          {t(evidenceMeta.labelKey)}
                        </span>
                        <span className="text-[10.5px] text-amber-200/85 truncate">
                          {other.geo?.city ?? t('constellation.unknownCity')}
                        </span>
                        {!crossCity && (
                          <span className="shrink-0 text-[9.5px] text-museum-muted/70">
                            {t('sheet.sameCity')}
                          </span>
                        )}
                      </div>
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-museum-muted transition-transform group-hover:translate-x-0.5 group-hover:text-amber-200" />
                    </div>
                    <p className="mt-1 text-xs font-medium text-museum-ink">
                      <span className="text-museum-muted font-normal mr-1">
                        {direction === 'out' ? '→' : '←'}
                      </span>
                      {other.title}{' '}
                      <span className="font-mono text-[10px] text-museum-muted">
                        ({formatCompactYear(other, isEn)})
                      </span>
                    </p>
                    {edge.note && (
                      <p className="mt-0.5 text-[11px] leading-snug text-museum-muted line-clamp-2">
                        {edge.note}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 8. Related Move DNA / Move Lab */}
        {relatedMoves.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-museum-ink/90">
              <Layers className="h-3.5 w-3.5 text-purple-300" />
              <span>{t('sheet.relatedMoves')}</span>
            </div>
            <div className="space-y-2">
              {relatedMoves.map((move) => (
                <div
                  key={move.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-purple-400/20 bg-purple-500/[0.07] px-3 py-2.5 transition-all hover:border-purple-300/45 hover:bg-purple-500/[0.12]"
                >
                  <button
                    type="button"
                    onClick={() => onFocusMove(move.id)}
                    className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer"
                  >
                    <p className="text-xs font-medium text-museum-ink">{move.title}</p>
                    <p className="text-[10.5px] text-purple-200/80 truncate">{move.tagline}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenMoveLab(move.id)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-full border border-purple-300/35 bg-purple-500/18 px-2 py-1 text-[10px] font-medium text-purple-100 hover:bg-purple-500/30 cursor-pointer"
                  >
                    <span>{t('sheet.labButton')}</span>
                    <ArrowRight className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 9. Sources & Archives */}
        {matchedSources.length > 0 && (
          <section className="space-y-2 pb-2">
            <p className="text-[11px] font-semibold tracking-wide text-museum-muted">
              {t('sheet.sources')}
            </p>
            <div className="space-y-1.5">
              {matchedSources.map((src) => (
                <div
                  key={src.id}
                  className="rounded-lg border border-white/8 bg-white/[0.02] px-2.5 py-2 text-[11px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-museum-ink/90">{src.title}</span>
                    {getSafeExternalUrl(src.url) && (
                      <a
                        href={getSafeExternalUrl(src.url)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-amber-200/80 hover:text-amber-200"
                        aria-label={t('sheet.openSourceAria', { title: src.title })}
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <p className="mt-0.5 text-[10px] text-museum-muted">
                    {src.author} ({src.year})
                    {src.publisher ? ` · ${src.publisher}` : ''}
                    {src.isbn ? ` · ISBN ${src.isbn}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
};
