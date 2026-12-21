import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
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
  PioneerProfile,
  StyleNode,
  StyleVideoSet,
} from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';

export interface GlobeSpotlightDesktopPlacement {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  height: number;
  isRight: boolean;
}

export interface GlobeSpotlightPanelProps {
  data: AtlasData;
  selectedStyleId: string | null;
  selectedClusterId: string | null;
  activeYear: number | null;
  calloutKey?: string;
  anchorPoint?: { x: number; y: number } | null;
  viewportSize?: { w: number; h: number };
  desktopPlacement?: GlobeSpotlightDesktopPlacement | null;
  onClose: () => void;
  onSelectStyle: (styleId: string) => void;
  onOpenMove: (moveId: string) => void;
  groovePlayer: GroovePlayerState;
}

const EDGE_KIND_META: Record<
  EdgeKind,
  { label: string; color: string; bg: string; border: string }
> = {
  lineage: {
    label: '师承',
    color: '#F4F1EA',
    bg: 'rgba(244, 241, 234, 0.08)',
    border: 'rgba(244, 241, 234, 0.24)',
  },
  influence: {
    label: '影响',
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.12)',
    border: 'rgba(96, 165, 250, 0.30)',
  },
  move_dna: {
    label: '动作基因',
    color: '#C084FC',
    bg: 'rgba(192, 132, 252, 0.12)',
    border: 'rgba(192, 132, 252, 0.30)',
  },
  venue_overlap: {
    label: '同场',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.12)',
    border: 'rgba(52, 211, 153, 0.30)',
  },
  contrast: {
    label: '同名辨析',
    color: '#FB923C',
    bg: 'rgba(251, 146, 60, 0.12)',
    border: 'rgba(251, 146, 60, 0.32)',
  },
  terminology: {
    label: '术语演变',
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.10)',
    border: 'rgba(148, 163, 184, 0.25)',
  },
};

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
  const hasBili = Boolean(videos.bilibili?.bvid);
  const hasYt = Boolean(videos.youtube?.videoId);

  const [source, setSource] = useState<'bilibili' | 'youtube'>(() =>
    hasBili ? 'bilibili' : hasYt ? 'youtube' : 'bilibili',
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    setSource(hasBili ? 'bilibili' : hasYt ? 'youtube' : 'bilibili');
    setLoadedKey(null);
  }, [styleId, hasBili, hasYt]);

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
              B站
            </button>
          ) : (
            <a
              href={biliSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium rounded-md text-museum-muted/85 hover:text-[#5CCBF2] transition-colors"
            >
              <span>B站待补充 · 去搜索</span>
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
              YouTube
            </button>
          ) : (
            <a
              href={ytSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium rounded-md text-museum-muted/85 hover:text-[#FF8A8A] transition-colors"
            >
              <span>YouTube待补充 · 去搜索</span>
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
            {clipStatus === 'verified' ? '已核验片段' : 'AI 初筛候选 · 欢迎校准'}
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
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/45 bg-amber-500/15 text-amber-200 shadow-lg transition-transform group-hover:scale-105">
              <Play className="h-5 w-5 fill-current ml-0.5" />
            </span>
            <div className="space-y-1 max-w-[90%]">
              <p className="text-xs font-medium text-museum-ink line-clamp-2">
                {clipTitle || '点击加载现场参考视频'}
              </p>
              <p className="text-[10.5px] text-museum-muted">
                点击加载 {effectiveSource === 'bilibili' ? 'B站' : 'YouTube'} 内嵌播放器
              </p>
            </div>
          </button>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <Video className="h-6 w-6 text-museum-muted/60" />
            <p className="text-xs text-museum-muted leading-relaxed">
              当前暂未收录直连视频 · 欢迎通过 GitHub 补充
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
            <span>{effectiveSource === 'bilibili' ? '去 B站打开' : '去 YouTube 打开'}</span>
            <ExternalLink className="h-3 w-3 opacity-75" />
          </a>
        )}
        <a
          href={biliSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-museum-border/70 bg-transparent px-2 py-1 text-[10.5px] text-museum-muted hover:text-museum-ink hover:border-museum-border transition-colors"
        >
          <span>搜 B站</span>
          <ExternalLink className="h-2.5 w-2.5 opacity-60" />
        </a>
        <a
          href={ytSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-museum-border/70 bg-transparent px-2 py-1 text-[10.5px] text-museum-muted hover:text-museum-ink hover:border-museum-border transition-colors"
        >
          <span>搜 YouTube</span>
          <ExternalLink className="h-2.5 w-2.5 opacity-60" />
        </a>
      </div>
    </div>
  );
}

export const GlobeSpotlightPanel: React.FC<GlobeSpotlightPanelProps> = ({
  data,
  selectedStyleId,
  selectedClusterId,
  activeYear,
  calloutKey,
  desktopPlacement,
  onClose,
  onSelectStyle,
  onOpenMove,
  groovePlayer,
}) => {
  const [showDeepDive, setShowDeepDive] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(() => new Set());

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

  const clusterStyles = useMemo<StyleNode[]>(() => {
    const targetCluster =
      selectedClusterId ?? (selectedStyleId ? styleById.get(selectedStyleId)?.geo?.clusterId : null);
    if (!targetCluster) return [];
    return data.styles
      .filter((s) => s.geo?.clusterId === targetCluster)
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
  }, [data.styles, selectedClusterId, selectedStyleId, styleById]);

  const activeStyle = useMemo<StyleNode | null>(() => {
    if (selectedStyleId) {
      const found = styleById.get(selectedStyleId);
      if (found) return found;
    }
    if (clusterStyles.length > 0) {
      if (activeYear !== null) {
        const closest = [...clusterStyles].sort(
          (a, b) => Math.abs(a.year - activeYear) - Math.abs(b.year - activeYear),
        )[0];
        if (closest) return closest;
      }
      return clusterStyles[0];
    }
    return null;
  }, [selectedStyleId, styleById, clusterStyles, activeYear]);

  useEffect(() => {
    setShowDeepDive(false);
  }, [activeStyle?.id]);

  // Linked pioneers (match style.pioneerIds AND reverse match pioneer.styleIds)
  const matchedPioneers = useMemo<PioneerProfile[]>(() => {
    if (!activeStyle) return [];
    const list = data.pioneers ?? [];
    if (list.length === 0) return [];
    const idSet = new Set(activeStyle.pioneerIds ?? []);
    return list.filter((p) => idSet.has(p.id) || (p.styleIds ?? []).includes(activeStyle.id));
  }, [activeStyle, data.pioneers]);

  // Fallback video from style.videos OR move comparisons matching style.id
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
          caption: `来自「${move.title}」对照台 · ${comp.accentCue}`,
        };
      }
    }
    return {
      set: {
        searchQueryBili: `${activeStyle.title} ${activeStyle.geo?.city ?? ''} dance`,
        searchQueryYt: `${activeStyle.title} ${activeStyle.geo?.city ?? ''} dance history`,
      },
      caption: '可点击下方按钮在 B站 / YouTube 检索该舞种现场片段。',
    };
  }, [activeStyle, data.moves]);

  // Groove presets linked to musicIds
  const playableGrooves = useMemo(() => {
    if (!activeStyle) return [];
    const seen = new Set<string>();
    const items: Array<{
      musicId: string;
      musicTitle: string;
      rhythmSignature: string;
      bpmRange: [number, number];
      presetId: NonNullable<ReturnType<typeof musicById.get>>['groovePreset'];
    }> = [];
    for (const mid of activeStyle.musicIds ?? []) {
      const bar = musicById.get(mid);
      if (!bar?.groovePreset || seen.has(bar.groovePreset)) continue;
      seen.add(bar.groovePreset);
      items.push({
        musicId: bar.id,
        musicTitle: bar.title,
        rhythmSignature: bar.rhythmSignature,
        bpmRange: bar.bpmRange,
        presetId: bar.groovePreset,
      });
    }
    return items;
  }, [activeStyle, musicById]);

  // Connected edges (prioritize cross-city, include same-city labeled cleanly)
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

  // Related moves
  const relatedMoves = useMemo(() => {
    if (!activeStyle) return [];
    return (data.moves ?? []).filter(
      (m) =>
        (m.styleIds ?? []).includes(activeStyle.id) ||
        (m.comparisons ?? []).some((c) => c.styleId === activeStyle.id),
    );
  }, [activeStyle, data.moves]);

  if (!activeStyle) return null;

  const family = familyById.get(activeStyle.family);
  const accentColor = family?.color ?? '#E8B04B';

  return (
    <aside
      key={calloutKey ?? selectedClusterId ?? 'spotlight'}
      aria-label="城市与舞种聚光灯面板"
      style={
        desktopPlacement
          ? {
              left: `${desktopPlacement.left}px`,
              top: `${desktopPlacement.top}px`,
              width: `${desktopPlacement.width}px`,
              maxHeight: `${desktopPlacement.maxHeight}px`,
              height: `${desktopPlacement.height}px`,
              transformOrigin: desktopPlacement.isRight ? 'left center' : 'right center',
              animation: 'calloutPopIn 280ms cubic-bezier(0.16, 1, 0.3, 1)',
            }
          : undefined
      }
      className={
        desktopPlacement
          ? 'pointer-events-auto absolute z-30 flex flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#0b0f1a]/94 text-museum-ink shadow-[0_24px_70px_rgba(0,0,0,0.72),0_0_1px_rgba(232,176,75,0.4)] backdrop-blur-xl'
          : 'pointer-events-auto fixed inset-x-0 bottom-0 z-30 flex max-h-[68vh] flex-col overflow-hidden rounded-t-2xl border border-white/12 bg-[#0b0f1a]/94 text-museum-ink shadow-[0_-16px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl'
      }
    >
      {/* Top gradient accent hairline */}
      <div
        className="h-[2px] w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
        }}
      />

      {/* 1. Location Header */}
      <div className="shrink-0 border-b border-white/10 px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-200/90">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="font-semibold tracking-wide">
                {activeStyle.geo?.city ?? '未知城市'}
              </span>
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

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭聚光灯面板"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-museum-muted transition-colors hover:border-white/25 hover:text-museum-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2. Cluster Style Switcher */}
        {clusterStyles.length > 1 && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-museum-muted">
              <span>同城舞种切换（点击即看）</span>
              <span>{clusterStyles.length} 项</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {clusterStyles.map((st) => {
                const isCurrent = st.id === activeStyle.id;
                const stColor = familyById.get(st.family)?.color ?? '#E8B04B';
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectStyle(st.id)}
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
                    <span className="font-mono text-[10px] opacity-85 mr-1">{st.year}</span>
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
              {activeStyle.yearLabel || activeStyle.year}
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
                <span>深入背景</span>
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
                <p className="text-[11px] font-semibold text-amber-200">历史辨析 / 争议提示</p>
                <p className="text-[11.5px] leading-relaxed text-amber-100/85">
                  {activeStyle.controversy}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* 4. 关键人物 · Pioneers */}
        {(matchedPioneers.length > 0 || (activeStyle.pioneers?.length ?? 0) > 0) && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-museum-ink/90">
              <User className="h-3.5 w-3.5 text-amber-300" />
              <span>关键人物 · Pioneers</span>
            </div>

            {matchedPioneers.length > 0 ? (
              <div className="space-y-2.5">
                {matchedPioneers.map((p) => {
                  const hasPhoto = Boolean(p.photo && !failedPhotos.has(p.photo));
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-amber-300/20 bg-gradient-to-br from-amber-500/[0.07] via-[#0e1320]/90 to-[#0b0f19]/90 p-3 space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        {hasPhoto ? (
                          <img
                            src={p.photo}
                            alt={p.cnName ? `${p.name}（${p.cnName}）` : p.name}
                            title={p.photoCredit ? `图片来源：${p.photoCredit}` : p.name}
                            loading="lazy"
                            onError={() => {
                              setFailedPhotos((prev) => {
                                const next = new Set(prev);
                                next.add(p.photo!);
                                return next;
                              });
                            }}
                            className="h-12 w-12 shrink-0 rounded-xl border border-amber-300/35 object-cover object-top shadow-md"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-300/45 bg-gradient-to-br from-amber-400/25 to-amber-700/20 font-editorial text-sm font-semibold text-amber-200 shadow-inner">
                            {getInitials(p.name)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                            <span className="text-sm font-semibold text-museum-ink">{p.name}</span>
                            {p.cnName && (
                              <span className="text-xs text-amber-200/85">{p.cnName}</span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[10.5px] text-museum-muted">
                            {p.role} · <span className="font-mono">{p.era}</span>
                          </p>
                          {hasPhoto && p.photoCredit && (
                            <p
                              className="mt-0.5 text-[9.5px] text-museum-muted/65 truncate"
                              title={p.photoCredit}
                            >
                              图片来源：{p.photoCredit}
                            </p>
                          )}
                        </div>
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-museum-ink/85">{p.bio}</p>
                      {p.signatureNote && (
                        <div className="rounded-lg border-l-2 border-amber-300/70 bg-amber-400/[0.08] px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-100/90">
                          {p.signatureNote}
                        </div>
                      )}
                    </div>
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
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-museum-ink/90">
              <Video className="h-3.5 w-3.5 text-sky-300" />
              <span>现场视频 · Archive Clips</span>
            </div>
            <SpotlightVideoCard
              styleId={activeStyle.id}
              videos={resolvedVideos.set}
              fallbackCaption={resolvedVideos.caption}
            />
          </section>
        )}

        {/* 6. 鼓点试听 */}
        {playableGrooves.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-museum-ink/90">
              <Music className="h-3.5 w-3.5 text-emerald-300" />
              <span>鼓点试听 · Groove Pulse</span>
            </div>
            <div className="space-y-2">
              {playableGrooves.map((item) => {
                const presetId = item.presetId!;
                const meta = GROOVE_PRESETS[presetId];
                const isActive = groovePlayer.isPlaying && groovePlayer.activePreset === presetId;
                return (
                  <button
                    key={item.musicId}
                    type="button"
                    onClick={() => groovePlayer.toggle(presetId, meta.defaultBpm)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                      isActive
                        ? 'border-emerald-400/50 bg-emerald-500/12 shadow-[0_0_18px_rgba(52,211,153,0.16)]'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-medium text-museum-ink truncate">{meta.name}</p>
                      <p className="text-[10.5px] text-museum-muted truncate">
                        {item.musicTitle} · {item.bpmRange[0]}–{item.bpmRange[1]} BPM
                      </p>
                    </div>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isActive
                          ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-200'
                          : 'border-white/15 bg-white/5 text-museum-ink'
                      }`}
                    >
                      {isActive ? (
                        <Square className="h-3 w-3 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 7. 跨城市脉络 */}
        {connections.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-museum-ink/90">
              <span>跨城市脉络</span>
              <span className="text-[10.5px] font-normal text-museum-muted">
                {connections.length} 条连线
              </span>
            </div>
            <div className="space-y-2">
              {connections.slice(0, 12).map(({ edge, direction, other, crossCity }) => {
                const meta = EDGE_KIND_META[edge.kind] ?? EDGE_KIND_META.influence;
                return (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onSelectStyle(other.id)}
                    className="group w-full rounded-xl border border-white/10 bg-white/[0.025] p-2.5 text-left transition-all hover:border-amber-300/35 hover:bg-white/[0.06] cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium"
                          style={{
                            color: meta.color,
                            backgroundColor: meta.bg,
                            borderColor: meta.border,
                          }}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[10.5px] text-amber-200/85 truncate">
                          {other.geo?.city ?? '未知城市'}
                        </span>
                        {!crossCity && (
                          <span className="shrink-0 text-[9.5px] text-museum-muted/70">同城</span>
                        )}
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-museum-muted transition-transform group-hover:translate-x-0.5 group-hover:text-amber-200" />
                    </div>
                    <p className="mt-1 text-xs font-medium text-museum-ink">
                      <span className="text-museum-muted font-normal mr-1">
                        {direction === 'out' ? '→' : '←'}
                      </span>
                      {other.title}{' '}
                      <span className="font-mono text-[10px] text-museum-muted">({other.year})</span>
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

        {/* 8. 关联动作对照台 */}
        {relatedMoves.length > 0 && (
          <section className="space-y-2.5 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-museum-ink/90">
              <Layers className="h-3.5 w-3.5 text-purple-300" />
              <span>关联动作对照台</span>
            </div>
            <div className="space-y-2">
              {relatedMoves.map((move) => (
                <button
                  key={move.id}
                  type="button"
                  onClick={() => onOpenMove(move.id)}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-purple-400/20 bg-purple-500/[0.07] px-3 py-2.5 text-left transition-all hover:border-purple-300/45 hover:bg-purple-500/[0.12] cursor-pointer"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-medium text-museum-ink">{move.title}</p>
                    <p className="text-[10.5px] text-purple-200/80 truncate">{move.tagline}</p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-purple-200/80 transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
};
