import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Layers,
  MapPin,
  Music,
  Play,
  Square,
  User,
  X,
} from 'lucide-react';
import type {
  AtlasData,
  Edge,
  MoveDNA,
  MusicBar,
  PioneerCategory,
  PioneerProfile,
  StyleNode,
} from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';
import { useLanguage } from '../i18n/LanguageContext';
import type { UiKey } from '../i18n/ui';
import { computeRadialSatellites, type ViewportBounds } from '../utils/labelLayout';
import { formatCompactYear } from '../utils/yearDisplay';
import { shortCityLabel } from '../utils/cityLabel';
import { isDirectionalEdge } from '../utils/edgeDirection';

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

export type GlobeFocus =
  | { type: 'city'; clusterId: string }
  | { type: 'style'; styleId: string }
  | { type: 'music'; musicId: string }
  | { type: 'pioneer'; pioneerId: string }
  | { type: 'move'; moveId: string };

export type DetailSheetMode = 'video' | 'encyclopedia' | null;

export interface GlobeRadialConstellationProps {
  data: AtlasData;
  focus: GlobeFocus | null;
  anchor: { x: number; y: number } | null;
  bounds: ViewportBounds;
  visibleStyleIds: Set<string>;
  onNavigateFocus: (next: GlobeFocus) => void;
  onOpenDetailSheet: (mode: Exclude<DetailSheetMode, null>, styleId: string) => void;
  onOpenMoveLab: (moveId: string) => void;
  onCloseFocus: () => void;
  groovePlayer: GroovePlayerState;
}

type SatelliteDescriptor =
  | {
      id: string;
      kind: 'video';
      width: number;
      height: number;
      badge: string;
      label: string;
    }
  | {
      id: string;
      kind: 'encyclopedia';
      width: number;
      height: number;
      label: string;
    }
  | {
      id: string;
      kind: 'pioneer';
      width: number;
      height: number;
      pioneer: PioneerProfile;
    }
  | {
      id: string;
      kind: 'music';
      width: number;
      height: number;
      music: MusicBar;
    }
  | {
      id: string;
      kind: 'move';
      width: number;
      height: number;
      move: MoveDNA;
    }
  | {
      id: string;
      kind: 'connection';
      width: number;
      height: number;
      other: StyleNode;
      direction: 'in' | 'out';
      crossCity: boolean;
      edge: Edge;
    };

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

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1))}…`;
}

function estimateTextWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    w += ch.charCodeAt(0) > 127 ? 11.2 : 6.4;
  }
  return w;
}

function getVideoAvailabilityBadge(
  style: StyleNode,
  moves: MoveDNA[],
  labels: { both: string; bili: string; yt: string; missing: string },
): string {
  let hasBili = Boolean(style.videos?.bilibili?.bvid);
  let hasYt = Boolean(style.videos?.youtube?.videoId);

  if (!hasBili && !hasYt) {
    for (const move of moves) {
      const comp = (move.comparisons ?? []).find((c) => c.styleId === style.id);
      if (comp?.videos) {
        hasBili = hasBili || Boolean(comp.videos.bilibili?.bvid);
        hasYt = hasYt || Boolean(comp.videos.youtube?.videoId);
      }
    }
  }

  if (hasBili && hasYt) return labels.both;
  if (hasBili) return labels.bili;
  if (hasYt) return labels.yt;
  return labels.missing;
}

function resolveClusterStyles(
  allStyles: StyleNode[],
  clusterId: string,
  visibleStyleIds: Set<string>,
): StyleNode[] {
  const inCluster = allStyles
    .filter((s) => s.geo?.clusterId === clusterId && visibleStyleIds.has(s.id))
    .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
  return inCluster;
}

const CONSTELLATION_STYLES = `
@keyframes satPopIn {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.6);
  }
  100% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
}
@keyframes hubPulse {
  0%, 100% {
    transform: translate(-50%, -50%) scale(1);
    opacity: 0.6;
  }
  50% {
    transform: translate(-50%, -50%) scale(1.22);
    opacity: 0.18;
  }
}
@keyframes dockSlideIn {
  0% {
    opacity: 0;
    transform: translate(-50%, -10px) scale(0.96);
  }
  100% {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
  }
}
@keyframes cardFadeIn {
  0% {
    opacity: 0;
    transform: scale(0.94);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}
`;

export const GlobeRadialConstellation: React.FC<GlobeRadialConstellationProps> = ({
  data,
  focus,
  anchor,
  bounds,
  visibleStyleIds,
  onNavigateFocus,
  onOpenDetailSheet,
  onOpenMoveLab,
  onCloseFocus,
  groovePlayer,
}) => {
  const { isEn, t } = useLanguage();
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
  const pioneerById = useMemo(
    () => new Map((data.pioneers ?? []).map((p) => [p.id, p])),
    [data.pioneers],
  );
  const moveById = useMemo(
    () => new Map((data.moves ?? []).map((m) => [m.id, m])),
    [data.moves],
  );

  const usableHeight = bounds.height - bounds.topPad - bounds.bottomPad;
  const useCompactSheet = bounds.width < 640 || usableHeight < 280;

  // Clamp a radial hub center using its exact rendered width/height so hub never clips bounds
  const clampHubCenter = (hubWidth: number, hubHeight: number) => {
    const rawX = anchor?.x ?? bounds.width / 2;
    const rawY = anchor?.y ?? bounds.height / 2;
    const halfW = hubWidth / 2 + 12;
    const halfH = hubHeight / 2 + 12;
    const minX = bounds.leftPad + halfW;
    const maxX = bounds.width - bounds.rightPad - halfW;
    const minY = bounds.topPad + halfH;
    const maxY = bounds.height - bounds.bottomPad - halfH;
    return {
      x: minX >= maxX ? (bounds.leftPad + bounds.width - bounds.rightPad) / 2 : Math.max(minX, Math.min(maxX, rawX)),
      y: minY >= maxY ? (bounds.topPad + bounds.height - bounds.bottomPad) / 2 : Math.max(minY, Math.min(maxY, rawY)),
    };
  };

  // Helper to mark photo error safely
  const markPhotoFailed = (url: string) => {
    setFailedPhotos((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  if (!focus) return null;

  // Render subtle portrait avatar with monogram fallback
  const renderAvatar = (p: PioneerProfile, sizeClass: string, textClass: string) => {
    const hasPhoto = Boolean(p.photo && !failedPhotos.has(p.photo));
    if (hasPhoto) {
      return (
        <img
          src={p.photo}
          alt={p.cnName && !isEn ? `${p.name} (${p.cnName})` : p.name}
          title={p.photoCredit ? `${t('constellation.photoCreditPrefix')}${p.photoCredit}` : p.name}
          loading="lazy"
          onError={() => markPhotoFailed(p.photo!)}
          className={`${sizeClass} shrink-0 border border-amber-300/40 object-cover object-top`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} flex shrink-0 items-center justify-center border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-amber-700/25 font-editorial font-semibold text-amber-200 ${textClass}`}
      >
        {getInitials(p.name)}
      </div>
    );
  };

  // ==================== 1. FOCUS: CITY ====================
  if (focus.type === 'city') {
    const cityStyles = resolveClusterStyles(data.styles, focus.clusterId, visibleStyleIds);
    const allClusterStyles = data.styles.filter((s) => s.geo?.clusterId === focus.clusterId);
    const cityName = cityStyles[0]?.geo?.city ?? allClusterStyles[0]?.geo?.city ?? focus.clusterId;
    const countryName = cityStyles[0]?.geo?.country ?? allClusterStyles[0]?.geo?.country;

    if (cityStyles.length === 0) return null;

    if (useCompactSheet) {
      return (
        <div className="pointer-events-none absolute inset-0 z-40">
          <style>{CONSTELLATION_STYLES}</style>
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 max-h-[min(60vh,320px)] overflow-y-auto rounded-t-2xl border-t border-x border-white/14 bg-[#0b0f1a]/96 px-3 pt-3 pb-5 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="truncate text-xs font-semibold text-museum-ink">{cityName}</span>
                <span className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-museum-muted">
                  {cityStyles.length}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseFocus}
                aria-label={t('constellation.closeFocus')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-museum-muted cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cityStyles.map((st) => {
                const color = familyById.get(st.family)?.color ?? '#E8B04B';
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onNavigateFocus({ type: 'style', styleId: st.id })}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[11.5px] text-museum-ink cursor-pointer"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-museum-muted">
                      {formatCompactYear(st, isEn)}
                    </span>
                    <span>{st.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    const inputs = cityStyles.map((st) => {
      const labelText = `${formatCompactYear(st, isEn)} ${truncateText(st.title, 26)}`;
      const w = Math.round(Math.min(256, Math.max(108, estimateTextWidth(labelText) + 42)));
      return { id: st.id, width: w, height: 34 };
    });

    const cityHubSub = `${countryName ? `${countryName} · ` : ''}${t('constellation.stylesCountBadge', { count: cityStyles.length })}`;
    const cityHubWidth = Math.round(
      Math.min(280, Math.max(168, Math.max(estimateTextWidth(cityName) * 1.08, estimateTextWidth(cityHubSub) * 0.9) + 68)),
    );
    const cityHubHeight = 54;
    const cityCenter = clampHubCenter(cityHubWidth, cityHubHeight);
    const placed = computeRadialSatellites(cityCenter.x, cityCenter.y, inputs, bounds, {
      baseRadius: cityStyles.length >= 6 ? 174 : 146,
      padX: 12,
      padY: 10,
      hubWidth: cityHubWidth,
      hubHeight: cityHubHeight,
    });
    const placedMap = new Map(placed.map((p) => [p.id, p]));

    return (
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <style>{CONSTELLATION_STYLES}</style>

        {/* Whisper-thin SVG spoke lines */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="citySpokeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5C76B" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          {cityStyles.map((st) => {
            const p = placedMap.get(st.id);
            if (!p) return null;
            const color = familyById.get(st.family)?.color ?? '#E8B04B';
            return (
              <g key={st.id}>
                <line
                  x1={cityCenter.x}
                  y1={cityCenter.y}
                  x2={p.x}
                  y2={p.y}
                  stroke={color}
                  strokeOpacity={0.34}
                  strokeWidth={1.15}
                  strokeDasharray="3 3"
                />
                <circle cx={p.x} cy={p.y} r={2} fill={color} fillOpacity={0.7} />
              </g>
            );
          })}
        </svg>

        {/* Pulsing anchor halo */}
        <div
          className="pointer-events-none absolute h-20 w-20 rounded-full border border-amber-300/40"
          style={{
            left: `${cityCenter.x}px`,
            top: `${cityCenter.y}px`,
            animation: 'hubPulse 2.4s ease-in-out infinite',
          }}
        />

        {/* Compact City Hub Badge */}
        <div
          className="pointer-events-auto absolute flex w-max max-w-[280px] items-center gap-2 rounded-full border border-amber-300/45 bg-[#0c111d]/92 px-3.5 py-2 shadow-[0_12px_36px_rgba(0,0,0,0.65),0_0_24px_rgba(232,176,75,0.22)] backdrop-blur-xl"
          style={{
            left: `${cityCenter.x}px`,
            top: `${cityCenter.y}px`,
            transform: 'translate(-50%, -50%)',
            animation: 'satPopIn 280ms cubic-bezier(0.16, 1, 0.3, 1) both',
          }}
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <div className="flex flex-col leading-tight">
            <span className="whitespace-nowrap text-xs font-semibold text-museum-ink">
              {cityName}
            </span>
            <span className="whitespace-nowrap text-[9.5px] text-museum-muted">
              {countryName ? `${countryName} · ` : ''}
              {t('constellation.stylesCountBadge', { count: cityStyles.length })}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseFocus}
            aria-label={t('constellation.collapseCity')}
            className="ml-1 flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-white/5 text-museum-muted transition-colors hover:border-white/30 hover:text-museum-ink cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        {/* Bloomed Style Capsules */}
        {cityStyles.map((st, idx) => {
          const p = placedMap.get(st.id);
          if (!p) return null;
          const color = familyById.get(st.family)?.color ?? '#E8B04B';
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onNavigateFocus({ type: 'style', styleId: st.id })}
              style={{
                left: `${p.x}px`,
                top: `${p.y}px`,
                width: `${p.width}px`,
                height: `${p.height}px`,
                animation: `satPopIn 320ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 32}ms both`,
              }}
              className="pointer-events-auto group absolute flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0c111d]/90 px-2.5 text-left shadow-[0_8px_24px_rgba(0,0,0,0.52)] backdrop-blur-md transition-colors hover:border-amber-300/60 hover:bg-[#141b2e]/95 cursor-pointer"
              title={t('constellation.styleTitleHint', {
                year: formatCompactYear(st, isEn),
                title: st.title,
              })}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full shadow-sm"
                style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}99` }}
              />
              <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-amber-200/80">
                {formatCompactYear(st, isEn)}
              </span>
              <span className="truncate text-[11px] font-medium text-museum-ink group-hover:text-white">
                {st.title}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  // ==================== 2. FOCUS: STYLE ====================
  if (focus.type === 'style') {
    const style = styleById.get(focus.styleId);
    if (!style) return null;

    const family = familyById.get(style.family);
    const accentColor = family?.color ?? '#E8B04B';
    const clusterId = style.geo?.clusterId;
    const sameCityOtherCount = clusterId
      ? data.styles.filter(
          (s) => s.geo?.clusterId === clusterId && visibleStyleIds.has(s.id) && s.id !== style.id,
        ).length
      : 0;

    // Build up to 8 categorized dimension satellites
    const videoBadge = getVideoAvailabilityBadge(style, data.moves ?? [], {
      both: t('constellation.videoReadyBoth'),
      bili: t('constellation.videoReadyBili'),
      yt: t('constellation.videoReadyYt'),
      missing: t('constellation.videoMissing'),
    });
    const videoLabel = t('constellation.playVideo');
    const videoWidth = Math.round(
      Math.min(224, Math.max(176, estimateTextWidth(videoLabel) + estimateTextWidth(videoBadge) + 64)),
    );
    const fullEntryLabel = t('constellation.fullEntry');
    const fullEntryWidth = Math.round(Math.min(168, Math.max(114, estimateTextWidth(fullEntryLabel) + 48)));
    const descriptors: SatelliteDescriptor[] = [
      {
        id: 'sat-video',
        kind: 'video',
        width: videoWidth,
        height: 36,
        badge: videoBadge,
        label: videoLabel,
      },
      {
        id: 'sat-encyclopedia',
        kind: 'encyclopedia',
        width: fullEntryWidth,
        height: 34,
        label: fullEntryLabel,
      },
    ];

    // Up to 2 diverse pioneers (preferring different categories when available)
    const pioneerIdSet = new Set(style.pioneerIds ?? []);
    const matchedPioneers = (data.pioneers ?? []).filter(
      (p) => pioneerIdSet.has(p.id) || (p.styleIds ?? []).includes(style.id),
    );
    const selectedPioneers: PioneerProfile[] = [];
    if (matchedPioneers.length > 0) {
      selectedPioneers.push(matchedPioneers[0]);
      if (matchedPioneers.length > 1) {
        const firstCat = matchedPioneers[0].category;
        const diverse = firstCat
          ? matchedPioneers.slice(1).find((p) => p.category && p.category !== firstCat)
          : undefined;
        selectedPioneers.push(diverse ?? matchedPioneers[1]);
      }
    }
    for (const p of selectedPioneers) {
      const displayName = truncateText(isEn ? p.name : p.cnName || p.name, 20);
      const w = Math.round(Math.min(206, Math.max(120, estimateTextWidth(displayName) + 48)));
      descriptors.push({
        id: `sat-pioneer-${p.id}`,
        kind: 'pioneer',
        width: w,
        height: 34,
        pioneer: p,
      });
    }

    // Up to 2 music chips
    const matchedMusic = (style.musicIds ?? [])
      .map((id) => musicById.get(id))
      .filter((m): m is MusicBar => Boolean(m));
    for (const m of matchedMusic.slice(0, 2)) {
      const title = truncateText(m.title, 22);
      const hasGroove = Boolean(m.groovePreset);
      const w = Math.round(
        Math.min(238, Math.max(148, estimateTextWidth(title) + (hasGroove ? 92 : 68))),
      );
      descriptors.push({
        id: `sat-music-${m.id}`,
        kind: 'music',
        width: w,
        height: 36,
        music: m,
      });
    }

    // Up to 1 Move DNA chip
    const matchedMove = (data.moves ?? []).find(
      (m) =>
        (m.styleIds ?? []).includes(style.id) ||
        (m.comparisons ?? []).some((c) => c.styleId === style.id),
    );
    if (matchedMove) {
      const shortMoveTitle = matchedMove.title.split(/[：:]/)[0].trim() || matchedMove.title;
      const label = truncateText(shortMoveTitle, 20);
      const w = Math.round(Math.min(228, Math.max(134, estimateTextWidth(label) + 46)));
      descriptors.push({
        id: `sat-move-${matchedMove.id}`,
        kind: 'move',
        width: w,
        height: 34,
        move: matchedMove,
      });
    }

    // Up to 2 Cross-City Connection chips
    const rawConnections: Array<{
      edge: Edge;
      direction: 'in' | 'out';
      other: StyleNode;
      crossCity: boolean;
    }> = [];
    for (const edge of data.edges ?? []) {
      if (edge.source === style.id) {
        const other = styleById.get(edge.target);
        if (other) {
          rawConnections.push({
            edge,
            direction: 'out',
            other,
            crossCity: Boolean(
              style.geo?.clusterId &&
                other.geo?.clusterId &&
                style.geo.clusterId !== other.geo.clusterId,
            ),
          });
        }
      } else if (edge.target === style.id) {
        const other = styleById.get(edge.source);
        if (other) {
          rawConnections.push({
            edge,
            direction: 'in',
            other,
            crossCity: Boolean(
              style.geo?.clusterId &&
                other.geo?.clusterId &&
                style.geo.clusterId !== other.geo.clusterId,
            ),
          });
        }
      }
    }
    rawConnections.sort((a, b) => Number(b.crossCity) - Number(a.crossCity));
    const remainingSlots = Math.max(0, 8 - descriptors.length);
    const unknownCity = t('constellation.unknownCity');
    for (const conn of rawConnections.slice(0, Math.min(2, remainingSlots))) {
      const arrowSym = isDirectionalEdge(conn.edge)
        ? conn.direction === 'out'
          ? '→'
          : '←'
        : '↔';
      const text = `${arrowSym} ${shortCityLabel(
        conn.other.geo?.city,
        unknownCity,
      )} · ${truncateText(conn.other.title, 16)}`;
      const w = Math.round(Math.min(234, Math.max(136, estimateTextWidth(text) + 34)));
      descriptors.push({
        id: `sat-conn-${conn.edge.id}`,
        kind: 'connection',
        width: w,
        height: 34,
        other: conn.other,
        direction: conn.direction,
        crossCity: conn.crossCity,
        edge: conn.edge,
      });
    }

    const finalSatellites = descriptors.slice(0, 8);

    if (useCompactSheet) {
      return (
        <div className="pointer-events-none absolute inset-0 z-40">
          <style>{CONSTELLATION_STYLES}</style>
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 max-h-[min(60vh,320px)] overflow-y-auto rounded-t-2xl border-t border-x border-white/14 bg-[#0b0f1a]/96 px-3 pt-3 pb-5 shadow-2xl backdrop-blur-xl space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: accentColor }}
                  />
                  <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-amber-200/85">
                    {formatCompactYear(style, isEn)}
                  </span>
                  <span className="truncate text-sm font-semibold text-museum-ink">
                    {style.title}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-museum-muted">
                  <span>{style.geo?.city ?? unknownCity}</span>
                  {clusterId && sameCityOtherCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigateFocus({ type: 'city', clusterId })}
                      className="text-amber-300 underline-offset-2 hover:underline cursor-pointer"
                    >
                      {t('constellation.sameCityShort', { count: sameCityOtherCount })}
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseFocus}
                aria-label={t('constellation.closeStyleFocus')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-museum-muted cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {finalSatellites.map((sat) => {
                if (sat.kind === 'video') {
                  return (
                    <button
                      key={sat.id}
                      type="button"
                      onClick={() => onOpenDetailSheet('video', style.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/18 px-3 py-1.5 text-[11px] font-medium text-amber-100 cursor-pointer"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>{sat.label}</span>
                      <span className="rounded bg-black/35 px-1 text-[9px] text-amber-200/90">
                        {sat.badge}
                      </span>
                    </button>
                  );
                }
                if (sat.kind === 'encyclopedia') {
                  return (
                    <button
                      key={sat.id}
                      type="button"
                      onClick={() => onOpenDetailSheet('encyclopedia', style.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.08] px-3 py-1.5 text-[11px] text-museum-ink cursor-pointer"
                    >
                      <BookOpen className="h-3 w-3 text-slate-300" />
                      <span>{sat.label}</span>
                    </button>
                  );
                }
                if (sat.kind === 'pioneer') {
                  return (
                    <button
                      key={sat.id}
                      type="button"
                      onClick={() =>
                        onNavigateFocus({ type: 'pioneer', pioneerId: sat.pioneer.id })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-500/10 px-3 py-1 text-[11px] text-amber-100 cursor-pointer"
                    >
                      {renderAvatar(sat.pioneer, 'h-4 w-4 rounded-full', 'text-[8px]')}
                      <span>{truncateText(isEn ? sat.pioneer.name : sat.pioneer.cnName || sat.pioneer.name, 24)}</span>
                    </button>
                  );
                }
                if (sat.kind === 'music') {
                  const hasGroove = Boolean(sat.music.groovePreset);
                  const isPlaying =
                    hasGroove &&
                    groovePlayer.isPlaying &&
                    groovePlayer.activePreset === sat.music.groovePreset &&
                    (groovePlayer.activeSourceId === null ||
                      groovePlayer.activeSourceId === sat.music.id);
                  return (
                    <div
                      key={sat.id}
                      className="inline-flex min-h-[38px] max-w-full items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-100"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigateFocus({ type: 'music', musicId: sat.music.id })}
                        className="inline-flex min-w-0 items-center gap-1 cursor-pointer"
                      >
                        <Music className="h-3 w-3 shrink-0 text-emerald-300" />
                        <span className="truncate">{sat.music.title}</span>
                      </button>
                      {hasGroove && (
                        <button
                          type="button"
                          aria-label={isPlaying ? t('constellation.stopGrooveAria') : t('constellation.previewGrooveAria')}
                          onClick={(e) => {
                            e.stopPropagation();
                            groovePlayer.toggle(
                              sat.music.groovePreset!,
                              GROOVE_PRESETS[sat.music.groovePreset!].defaultBpm,
                              sat.music.id,
                            );
                          }}
                          className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/25 text-emerald-100 cursor-pointer"
                        >
                          {isPlaying ? (
                            <Square className="h-2.5 w-2.5 fill-current" />
                          ) : (
                            <Play className="h-2.5 w-2.5 fill-current ml-0.5" />
                          )}
                        </button>
                      )}
                    </div>
                  );
                }
                if (sat.kind === 'move') {
                  const shortMoveTitle = sat.move.title.split(/[：:]/)[0].trim() || sat.move.title;
                  return (
                    <button
                      key={sat.id}
                      type="button"
                      onClick={() => onNavigateFocus({ type: 'move', moveId: sat.move.id })}
                      className="inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-500/12 px-3 py-1 text-[11px] text-purple-100 cursor-pointer"
                    >
                      <Layers className="h-3 w-3 shrink-0 text-purple-300" />
                      <span className="truncate">{shortMoveTitle}</span>
                    </button>
                  );
                }
                return (
                  <button
                    key={sat.id}
                    type="button"
                    onClick={() => onNavigateFocus({ type: 'style', styleId: sat.other.id })}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[11px] text-sky-100 cursor-pointer"
                  >
                    <span>
                      {isDirectionalEdge(sat.edge)
                        ? sat.direction === 'out'
                          ? '→'
                          : '←'
                        : '↔'}
                    </span>
                    <span>{shortCityLabel(sat.other.geo?.city, unknownCity)}</span>
                    <span className="opacity-70">·</span>
                    <span>{truncateText(sat.other.title, 12)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    const compactYearText = formatCompactYear(style, isEn);
    const cityLabelText = style.geo?.city ?? unknownCity;
    const styleHubWidth = Math.round(
      Math.min(
        318,
        Math.max(
          196,
          Math.max(
            estimateTextWidth(`${compactYearText} ${style.title}`) * 1.12 + 72,
            estimateTextWidth(cityLabelText) * 0.95 + 64,
          ),
        ),
      ),
    );
    const styleHubHeight = clusterId && sameCityOtherCount > 0 ? 86 : 62;
    const styleCenter = clampHubCenter(styleHubWidth, styleHubHeight);

    const placed = computeRadialSatellites(
      styleCenter.x,
      styleCenter.y,
      finalSatellites.map((s) => ({ id: s.id, width: s.width, height: s.height })),
      bounds,
      {
        baseRadius: 168,
        padX: 12,
        padY: 10,
        hubWidth: styleHubWidth,
        hubHeight: styleHubHeight,
      },
    );
    const placedMap = new Map(placed.map((p) => [p.id, p]));

    const spokeColorForKind = (kind: SatelliteDescriptor['kind']): string => {
      switch (kind) {
        case 'video':
          return '#F59E0B';
        case 'encyclopedia':
          return '#CBD5E1';
        case 'pioneer':
          return '#FBBF24';
        case 'music':
          return '#34D399';
        case 'move':
          return '#C084FC';
        case 'connection':
          return '#60A5FA';
      }
    };

    return (
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <style>{CONSTELLATION_STYLES}</style>

        {/* Radiating Spoke Lines */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {finalSatellites.map((sat) => {
            const p = placedMap.get(sat.id);
            if (!p) return null;
            const color = spokeColorForKind(sat.kind);
            return (
              <g key={sat.id}>
                <line
                  x1={styleCenter.x}
                  y1={styleCenter.y}
                  x2={p.x}
                  y2={p.y}
                  stroke={color}
                  strokeOpacity={sat.kind === 'video' ? 0.52 : 0.32}
                  strokeWidth={sat.kind === 'video' ? 1.4 : 1.1}
                  strokeDasharray={sat.kind === 'connection' ? '4 3' : undefined}
                />
                <circle cx={p.x} cy={p.y} r={2.2} fill={color} fillOpacity={0.78} />
              </g>
            );
          })}
        </svg>

        {/* Subtle pulsing hub ring */}
        <div
          className="pointer-events-none absolute h-24 w-24 rounded-full"
          style={{
            left: `${styleCenter.x}px`,
            top: `${styleCenter.y}px`,
            border: `1px solid ${accentColor}66`,
            animation: 'hubPulse 2.6s ease-in-out infinite',
          }}
        />

        {/* Style Hub Pill */}
        <div
          className="pointer-events-auto absolute flex w-max max-w-[310px] flex-col rounded-2xl border bg-[#0c111d]/94 px-3.5 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.72)] backdrop-blur-xl"
          style={{
            left: `${styleCenter.x}px`,
            top: `${styleCenter.y}px`,
            borderColor: `${accentColor}88`,
            boxShadow: `0 14px 40px rgba(0,0,0,0.7), 0 0 28px ${accentColor}30`,
            transform: 'translate(-50%, -50%)',
            animation: 'satPopIn 280ms cubic-bezier(0.16, 1, 0.3, 1) both',
          }}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
                <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-amber-200/85">
                  {compactYearText}
                </span>
                <span
                  title={style.title}
                  className="truncate text-[12.5px] font-semibold text-museum-ink"
                >
                  {style.title}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-museum-muted">
                <span className="truncate">{cityLabelText}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseFocus}
              aria-label={t('constellation.collapseStyle')}
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-museum-muted hover:border-white/30 hover:text-museum-ink cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          {clusterId && sameCityOtherCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateFocus({ type: 'city', clusterId })}
              className="mt-1.5 inline-flex items-center gap-1 self-start rounded-full border border-amber-300/25 bg-amber-500/10 px-2 py-0.5 text-[9.5px] text-amber-200 transition-colors hover:border-amber-300/50 hover:bg-amber-500/18 cursor-pointer"
            >
              <ArrowLeft className="h-2.5 w-2.5" />
              <span>{t('constellation.sameCityStyles', { count: sameCityOtherCount })}</span>
            </button>
          )}
        </div>

        {/* Bloomed Dimension Satellites */}
        {finalSatellites.map((sat, idx) => {
          const p = placedMap.get(sat.id);
          if (!p) return null;
          const animStyle: React.CSSProperties = {
            left: `${p.x}px`,
            top: `${p.y}px`,
            width: `${p.width}px`,
            height: `${p.height}px`,
            animation: `satPopIn 320ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 32}ms both`,
          };

          if (sat.kind === 'video') {
            return (
              <button
                key={sat.id}
                type="button"
                onClick={() => onOpenDetailSheet('video', style.id)}
                style={animStyle}
                className="pointer-events-auto group absolute flex items-center justify-between gap-1.5 rounded-full border border-amber-400/55 bg-gradient-to-r from-amber-500/26 via-rose-500/18 to-amber-500/20 px-3 text-left text-[11px] font-medium text-amber-100 shadow-[0_10px_28px_rgba(0,0,0,0.58),0_0_20px_rgba(245,158,11,0.28)] backdrop-blur-md transition-colors hover:border-amber-300 hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Play className="h-3.5 w-3.5 shrink-0 fill-current text-amber-200" />
                  <span className="truncate">{sat.label}</span>
                </span>
                <span className="shrink-0 rounded-full bg-black/40 px-1.5 py-0.5 text-[9px] font-medium text-amber-200/95">
                  {sat.badge}
                </span>
              </button>
            );
          }

          if (sat.kind === 'encyclopedia') {
            return (
              <button
                key={sat.id}
                type="button"
                onClick={() => onOpenDetailSheet('encyclopedia', style.id)}
                style={animStyle}
                className="pointer-events-auto group absolute flex items-center justify-center gap-1.5 rounded-full border border-white/22 bg-[#0d1220]/92 px-3 text-[11px] font-medium text-museum-ink shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors hover:border-white/45 hover:bg-[#171f33] cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                <span>{sat.label}</span>
              </button>
            );
          }

          if (sat.kind === 'pioneer') {
            return (
              <button
                key={sat.id}
                type="button"
                onClick={() => onNavigateFocus({ type: 'pioneer', pioneerId: sat.pioneer.id })}
                style={animStyle}
                title={t('constellation.pioneerTitleHint', { name: sat.pioneer.name })}
                className="pointer-events-auto group absolute flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-[#0e121e]/92 pl-1.5 pr-2.5 text-left text-[11px] text-amber-100 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors hover:border-amber-300/70 hover:bg-[#181f30] cursor-pointer"
              >
                {renderAvatar(sat.pioneer, 'h-5 w-5 rounded-full', 'text-[8.5px]')}
                <span className="truncate font-medium">
                  {isEn ? sat.pioneer.name : sat.pioneer.cnName || sat.pioneer.name}
                </span>
              </button>
            );
          }

          if (sat.kind === 'music') {
            const hasGroove = Boolean(sat.music.groovePreset);
            const isPlaying =
              hasGroove &&
              groovePlayer.isPlaying &&
              groovePlayer.activePreset === sat.music.groovePreset &&
              (groovePlayer.activeSourceId === null ||
                groovePlayer.activeSourceId === sat.music.id);
            return (
              <div
                key={sat.id}
                style={animStyle}
                className={`pointer-events-auto absolute flex items-center justify-between gap-1 rounded-full border pl-2.5 pr-1.5 text-[11px] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors ${
                  isPlaying
                    ? 'border-emerald-300/70 bg-emerald-500/20 text-emerald-100'
                    : 'border-emerald-400/35 bg-[#0b131d]/92 text-emerald-100 hover:border-emerald-300/65'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onNavigateFocus({ type: 'music', musicId: sat.music.id })}
                  title={t('constellation.musicTitleHint', { title: sat.music.title })}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                >
                  <Music className="h-3 w-3 shrink-0 text-emerald-300" />
                  <span className="truncate font-medium">{sat.music.title}</span>
                  <span className="shrink-0 font-mono text-[9px] text-emerald-200/75">
                    {sat.music.bpmRange[0]}
                  </span>
                </button>
                {hasGroove && (
                  <button
                    type="button"
                    aria-label={isPlaying ? t('constellation.stopGrooveAria') : t('constellation.previewGrooveAria')}
                    onClick={(e) => {
                      e.stopPropagation();
                      groovePlayer.toggle(
                        sat.music.groovePreset!,
                        GROOVE_PRESETS[sat.music.groovePreset!].defaultBpm,
                        sat.music.id,
                      );
                    }}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                      isPlaying
                        ? 'border-emerald-200/70 bg-emerald-400/30 text-white'
                        : 'border-emerald-300/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/30'
                    }`}
                  >
                    {isPlaying ? (
                      <Square className="h-2.5 w-2.5 fill-current" />
                    ) : (
                      <Play className="h-2.5 w-2.5 fill-current ml-0.5" />
                    )}
                  </button>
                )}
              </div>
            );
          }

          if (sat.kind === 'move') {
            const shortMoveTitle = sat.move.title.split(/[：:]/)[0].trim() || sat.move.title;
            return (
              <button
                key={sat.id}
                type="button"
                onClick={() => onNavigateFocus({ type: 'move', moveId: sat.move.id })}
                style={animStyle}
                title={t('constellation.moveTitleHint', { title: sat.move.title })}
                className="pointer-events-auto group absolute flex items-center gap-1.5 rounded-full border border-purple-400/40 bg-[#120f21]/92 px-2.5 text-left text-[11px] font-medium text-purple-100 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors hover:border-purple-300/75 hover:bg-[#1e1736] cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5 shrink-0 text-purple-300" />
                <span className="truncate">{shortMoveTitle}</span>
              </button>
            );
          }

          // connection
          return (
            <button
              key={sat.id}
              type="button"
              onClick={() => onNavigateFocus({ type: 'style', styleId: sat.other.id })}
              style={animStyle}
              title={sat.edge.note || `${sat.other.geo?.city ?? ''} · ${sat.other.title}`}
              className="pointer-events-auto group absolute flex items-center gap-1 rounded-full border border-sky-400/35 bg-[#0c1422]/92 px-2.5 text-left text-[11px] text-sky-100 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors hover:border-sky-300/70 hover:bg-[#132036] cursor-pointer"
            >
              <span className="shrink-0 text-sky-300 font-semibold">
                {isDirectionalEdge(sat.edge) ? (sat.direction === 'out' ? '→' : '←') : '↔'}
              </span>
              <span className="shrink-0 text-[10px] text-sky-200/80">
                {shortCityLabel(sat.other.geo?.city, unknownCity)}
              </span>
              <span className="shrink-0 opacity-50">·</span>
              <span className="truncate font-medium">{sat.other.title}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // ==================== 3. FOCUS: MUSIC ====================
  if (focus.type === 'music') {
    const music = musicById.get(focus.musicId);
    if (!music) return null;

    const linkedStyles = data.styles
      .filter((s) => (s.musicIds ?? []).includes(music.id))
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));

    const hasGroove = Boolean(music.groovePreset);
    const isPlaying =
      hasGroove && groovePlayer.isPlaying && groovePlayer.activePreset === music.groovePreset;

    const dockContent = (
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-300/35 bg-emerald-500/15"
              style={{
                borderColor: `${music.color || '#34D399'}66`,
                backgroundColor: `${music.color || '#34D399'}22`,
              }}
            >
              <Music className="h-4 w-4" style={{ color: music.color || '#6EE7B7' }} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-museum-ink">{music.title}</h3>
                <span className="rounded-full border border-white/12 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-amber-200/90">
                  {music.bpmRange[0]}–{music.bpmRange[1]} BPM
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-museum-muted">
                  {music.rhythmSignature}
                </span>
              </div>
              {music.description && (
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-museum-muted">
                  {music.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {hasGroove && (
              <button
                type="button"
                onClick={() =>
                  groovePlayer.toggle(
                    music.groovePreset!,
                    GROOVE_PRESETS[music.groovePreset!].defaultBpm,
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  isPlaying
                    ? 'border-emerald-300/70 bg-emerald-500/25 text-white'
                    : 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    <span>{t('constellation.stopGroove')}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 fill-current" />
                    <span>{t('constellation.previewGroove')}</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onCloseFocus}
              aria-label={t('constellation.closeMusicFocus')}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-museum-muted transition-colors hover:border-white/30 hover:text-museum-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Linked Styles & Cities strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-[10px] text-museum-muted">
            {t('constellation.drivenStyles', { count: linkedStyles.length })}
          </span>
          {linkedStyles.map((st) => {
            const stColor = familyById.get(st.family)?.color ?? '#E8B04B';
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onNavigateFocus({ type: 'style', styleId: st.id })}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10.5px] text-museum-ink transition-colors hover:border-amber-300/50 hover:bg-white/[0.1] sm:min-h-0 cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: stColor }} />
                <span className="text-amber-200/80">
                  {shortCityLabel(st.geo?.city, t('constellation.unknownCity'))}
                </span>
                <span className="text-museum-muted">·</span>
                <span>{st.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    );

    if (useCompactSheet) {
      return (
        <div className="pointer-events-none absolute inset-0 z-40">
          <style>{CONSTELLATION_STYLES}</style>
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 max-h-[min(60vh,320px)] overflow-y-auto rounded-t-2xl border-t border-x border-emerald-400/30 bg-[#0b0f1a]/96 px-3 pt-3 pb-5 shadow-2xl backdrop-blur-xl">
            {dockContent}
          </div>
        </div>
      );
    }

    return (
      <div className="pointer-events-none absolute inset-0 z-20">
        <style>{CONSTELLATION_STYLES}</style>
        <div
          className="pointer-events-auto absolute w-[calc(100%-32px)] max-w-2xl rounded-2xl border border-white/15 bg-[#0b101c]/92 px-4 py-3 shadow-[0_18px_48px_rgba(0,0,0,0.68)] backdrop-blur-xl"
          style={{
            top: `${Math.max(bounds.topPad + 6, 152)}px`,
            left: '50%',
            animation: 'dockSlideIn 260ms cubic-bezier(0.16, 1, 0.3, 1) both',
          }}
        >
          {dockContent}
        </div>
      </div>
    );
  }

  // ==================== 4. FOCUS: PIONEER ====================
  if (focus.type === 'pioneer') {
    const pioneer = pioneerById.get(focus.pioneerId);
    if (!pioneer) return null;

    const linkedStyles = data.styles
      .filter(
        (s) =>
          (pioneer.styleIds ?? []).includes(s.id) || (s.pioneerIds ?? []).includes(pioneer.id),
      )
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));

    const catMeta = pioneer.category ? PIONEER_CAT_META[pioneer.category] : null;

    const cardContent = (
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0">
            {renderAvatar(pioneer, 'h-14 w-14 rounded-xl shadow-md', 'text-base')}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-amber-200/85">
                {catMeta ? (
                  <span
                    className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium leading-none ${catMeta.className}`}
                  >
                    {t(catMeta.labelKey)}
                  </span>
                ) : (
                  <>
                    <User className="h-3 w-3" />
                    <span>{t('constellation.bioHint')}</span>
                  </>
                )}
                <span className="font-mono text-[10px] text-museum-muted">{pioneer.era}</span>
              </div>
              <h3 className="mt-1 text-sm font-semibold leading-snug text-museum-ink">
                {pioneer.name}
              </h3>
              {pioneer.cnName && !isEn && (
                <p className="text-xs text-amber-200/90 leading-tight">{pioneer.cnName}</p>
              )}
              <p className="mt-0.5 text-[10px] text-museum-muted">
                {pioneer.role}
              </p>
              {pioneer.city && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-amber-200/75">
                  <MapPin className="h-2.5 w-2.5 shrink-0" />
                  <span>{pioneer.city}</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseFocus}
            aria-label={t('constellation.closePioneerCard')}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-museum-muted hover:border-white/30 hover:text-museum-ink cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="line-clamp-6 text-[11.5px] leading-relaxed text-museum-ink/88">
          {pioneer.bio}
        </p>

        {pioneer.signatureNote && (
          <div className="rounded-lg border-l-2 border-amber-300/75 bg-amber-500/[0.09] px-2.5 py-1.5 text-[10.5px] leading-relaxed text-amber-100/90">
            {pioneer.signatureNote}
          </div>
        )}

        {linkedStyles.length > 0 && (
          <div className="space-y-1.5 pt-0.5">
            <p className="text-[10px] text-museum-muted">{t('constellation.shapedStyles')}</p>
            <div className="flex flex-wrap gap-1.5">
              {linkedStyles.map((st) => {
                const stColor = familyById.get(st.family)?.color ?? '#E8B04B';
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onNavigateFocus({ type: 'style', styleId: st.id })}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-white/14 bg-white/[0.05] px-2.5 py-1 text-[10.5px] text-museum-ink transition-colors hover:border-amber-300/55 hover:bg-white/[0.1] sm:min-h-0 cursor-pointer"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: stColor }}
                    />
                    <span className="text-amber-200/80">
                      {shortCityLabel(st.geo?.city, t('constellation.unknownCity'))}
                    </span>
                    <span className="text-museum-muted">·</span>
                    <span>{st.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );

    if (useCompactSheet) {
      return (
        <div className="pointer-events-none absolute inset-0 z-40">
          <style>{CONSTELLATION_STYLES}</style>
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 max-h-[min(60vh,320px)] overflow-y-auto rounded-t-2xl border-t border-x border-amber-300/35 bg-[#0b0f1a]/96 px-3.5 pt-3 pb-5 shadow-2xl backdrop-blur-xl">
            {cardContent}
          </div>
        </div>
      );
    }

    // Smart anchor placement clearing HUD and Time Scrubber
    const CARD_W = 310;
    const CARD_EST_H = 260;
    let cardLeft: number;
    let cardTop: number;
    let hasLeader = false;
    let leaderEndX = 0;
    let leaderEndY = 0;

    if (anchor) {
      const placeRight = anchor.x < bounds.width * 0.56;
      const rawLeft = placeRight ? anchor.x + 56 : anchor.x - 56 - CARD_W;
      const minLeft = bounds.leftPad;
      const maxLeft = Math.max(minLeft, bounds.width - bounds.rightPad - CARD_W);
      cardLeft = Math.max(minLeft, Math.min(maxLeft, rawLeft));

      const rawTop = anchor.y - CARD_EST_H / 2;
      const minTop = bounds.topPad;
      const maxTop = Math.max(minTop, bounds.height - bounds.bottomPad - CARD_EST_H);
      cardTop = Math.max(minTop, Math.min(maxTop, rawTop));

      hasLeader = true;
      leaderEndX = placeRight ? cardLeft : cardLeft + CARD_W;
      leaderEndY = cardTop + Math.min(CARD_EST_H * 0.45, Math.max(40, anchor.y - cardTop));
    } else {
      cardLeft = Math.max(bounds.leftPad, (bounds.width - CARD_W) / 2);
      cardTop = Math.max(bounds.topPad, 112);
    }

    return (
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <style>{CONSTELLATION_STYLES}</style>
        {hasLeader && anchor && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            <line
              x1={anchor.x}
              y1={anchor.y}
              x2={leaderEndX}
              y2={leaderEndY}
              stroke="#FBBF24"
              strokeOpacity={0.48}
              strokeWidth={1.2}
              strokeDasharray="3 3"
            />
            <circle cx={anchor.x} cy={anchor.y} r={4} fill="#FBBF24" fillOpacity={0.85} />
            <circle
              cx={anchor.x}
              cy={anchor.y}
              r={9}
              fill="none"
              stroke="#FBBF24"
              strokeOpacity={0.4}
              strokeWidth={1.2}
            />
          </svg>
        )}
        <div
          className="pointer-events-auto absolute w-[310px] rounded-2xl border border-amber-300/35 bg-[#0c111d]/94 p-3.5 shadow-[0_20px_54px_rgba(0,0,0,0.72),0_0_24px_rgba(245,158,11,0.14)] backdrop-blur-xl"
          style={{
            left: `${cardLeft}px`,
            top: `${cardTop}px`,
            animation: 'cardFadeIn 240ms cubic-bezier(0.16, 1, 0.3, 1) both',
          }}
        >
          {cardContent}
        </div>
      </div>
    );
  }

  // ==================== 5. FOCUS: MOVE DNA ====================
  if (focus.type === 'move') {
    const move = moveById.get(focus.moveId);
    if (!move) return null;

    const linkedStyles = data.styles
      .filter(
        (s) =>
          (move.styleIds ?? []).includes(s.id) ||
          (move.comparisons ?? []).some((c) => c.styleId === s.id),
      )
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));

    const moveContent = (
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-400/35 bg-purple-500/18">
              <Layers className="h-4 w-4 text-purple-300" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="text-sm font-semibold text-museum-ink">{move.title}</h3>
                {move.enTitle && move.enTitle !== move.title && (
                  <span className="text-[11px] text-purple-200/75">{move.enTitle}</span>
                )}
              </div>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-museum-muted">{move.tagline}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenMoveLab(move.id)}
              className="inline-flex items-center gap-1 rounded-full border border-purple-300/45 bg-purple-500/20 px-3 py-1 text-[11px] font-medium text-purple-100 transition-colors hover:border-purple-300/80 hover:bg-purple-500/30 cursor-pointer whitespace-nowrap"
            >
              <span>{t('constellation.openMoveLab')}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onCloseFocus}
              aria-label={t('constellation.closeMoveFocus')}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-museum-muted hover:border-white/30 hover:text-museum-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-[10px] text-museum-muted">{t('constellation.sharedStyles')}</span>
          {linkedStyles.map((st) => {
            const stColor = familyById.get(st.family)?.color ?? '#C084FC';
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onNavigateFocus({ type: 'style', styleId: st.id })}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10.5px] text-museum-ink transition-colors hover:border-purple-300/55 hover:bg-white/[0.1] sm:min-h-0 cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: stColor }} />
                <span className="text-purple-200/85">
                  {shortCityLabel(st.geo?.city, t('constellation.unknownCity'))}
                </span>
                <span className="text-museum-muted">·</span>
                <span>{st.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    );

    if (useCompactSheet) {
      return (
        <div className="pointer-events-none absolute inset-0 z-40">
          <style>{CONSTELLATION_STYLES}</style>
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 max-h-[min(60vh,320px)] overflow-y-auto rounded-t-2xl border-t border-x border-purple-400/35 bg-[#0b0f1a]/96 px-3 pt-3 pb-5 shadow-2xl backdrop-blur-xl">
            {moveContent}
          </div>
        </div>
      );
    }

    return (
      <div className="pointer-events-none absolute inset-0 z-20">
        <style>{CONSTELLATION_STYLES}</style>
        <div
          className="pointer-events-auto absolute w-[calc(100%-32px)] max-w-2xl rounded-2xl border border-purple-400/30 bg-[#0d101f]/92 px-4 py-3 shadow-[0_18px_48px_rgba(0,0,0,0.68),0_0_24px_rgba(192,132,252,0.14)] backdrop-blur-xl"
          style={{
            top: `${Math.max(bounds.topPad + 6, 152)}px`,
            left: '50%',
            animation: 'dockSlideIn 260ms cubic-bezier(0.16, 1, 0.3, 1) both',
          }}
        >
          {moveContent}
        </div>
      </div>
    );
  }

  return null;
};
