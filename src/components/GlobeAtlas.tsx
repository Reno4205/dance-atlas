import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeInstance } from 'globe.gl';
import * as THREE from 'three';
import * as topojson from 'topojson-client';
import countriesTopo from 'world-atlas/countries-110m.json';
import usStatesTopo from 'us-atlas/states-10m.json';
import {
  ArrowLeft,
  ChevronRight,
  Compass,
  Globe as GlobeIcon,
  Layers,
  MapPin,
  Music,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type {
  AtlasData,
  Edge,
  EdgeKind,
  MoveDNA,
  MusicBar,
  PioneerProfile,
  StyleNode,
} from '../types/atlas';
import type { GroovePlayerState } from '../audio/grooveEngine';
import { useLanguage } from '../i18n/LanguageContext';
import type { UiKey } from '../i18n/ui';
import { formatCompactYear } from '../utils/yearDisplay';
import { parseCityLabel } from '../utils/cityLabel';
import { isStyleVisibleAtTime, MIN_TIMELINE_YEAR } from '../utils/timeVisibility';
import { isDirectionalEdge } from '../utils/edgeDirection';
import {
  isPointVisibleOnGlobe,
  resolveLabelCollisions,
  type LabelInput,
  type LabelPlaced,
  type ViewportBounds,
} from '../utils/labelLayout';
import {
  GlobeRadialConstellation,
  type DetailSheetMode,
  type GlobeFocus,
} from './GlobeRadialConstellation';
import { GlobeSpotlightPanel } from './GlobeSpotlightPanel';

export interface GlobeAtlasProps {
  data: AtlasData;
  selectedStyleId: string | null;
  highlightStyleIds?: string[];
  onSelectStyle: (styleId: string | null) => void;
  onOpenMove: (moveId: string) => void;
  groovePlayer: GroovePlayerState;
}

type TimeMode = 'cumulative' | 'window' | 'all';

interface CityCluster {
  clusterId: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  styles: StyleNode[];
  leadStyle: StyleNode;
  color: string;
  count: number;
  hasBirthPulse: boolean;
  isSelected: boolean;
  isHighlighted: boolean;
  isHub: boolean;
  isDimmed: boolean;
}

interface GlobeArcDatum {
  id: string;
  edge: Edge;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string | [string, string];
  label: string;
  isActive: boolean;
  isDimmed: boolean;
}

interface BorderPath {
  points: Array<{ lat: number; lng: number }>;
}

type SearchResultKind = 'city' | 'style' | 'pioneer' | 'music' | 'move';

interface SearchResultItem {
  key: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  accentColor: string;
  focus: GlobeFocus;
  score: number;
}

const MIN_YEAR = MIN_TIMELINE_YEAR;
const DEFAULT_MAX_YEAR = 2025;
// Frame the Atlantic diaspora (West Africa, Caribbean, Americas & Western Europe) on entry
const INITIAL_POV = { lat: 20, lng: -46, altitude: 2.05 };
let hasAutoPlayedIntro = false;

type EntryHookId = 'latin' | 'urban';

const ENTRY_HOOK_CONFIG: Record<
  EntryHookId,
  {
    styleIds: string[];
    pov: { lat: number; lng: number; altitude: number };
    bannerKey: UiKey;
    ctaKey: UiKey;
  }
> = {
  latin: {
    styleIds: [
      'yoruba-roots',
      'orishas',
      'cuban-rumba',
      'cuban-son',
      'salsa',
      'latboog',
      'oakboog',
      'popping',
      'breaking',
      'houseny',
      'bachata',
      'bachata-sensual',
    ],
    pov: { lat: 24, lng: -76, altitude: 1.85 },
    bannerKey: 'globe.hookBannerLatin',
    ctaKey: 'globe.hookOpenMoves',
  },
  urban: {
    styleIds: ['jazz', 'jazzfunk', 'commercial', 'udc', 'kpop', 'million', 'term'],
    pov: { lat: 36, lng: 14, altitude: 2.25 },
    bannerKey: 'globe.hookBannerUrban',
    ctaKey: 'globe.hookOpenTerm',
  },
};

function getIntroStoryCaption(year: number, isEn: boolean): string {
  if (year < 1910) {
    return isEn
      ? 'West African Yoruba Roots · Polycentric drums & sacred movement'
      : '西非约鲁巴古源 · 多中心律动与圣鼓传统';
  }
  if (year < 1927) {
    return isEn
      ? 'Cuba & Brazil · Rumba, Son & Samba take root across the Atlantic'
      : '古巴与巴西 · Rumba、Son 与桑巴在跨大西洋院落生根';
  }
  if (year < 1947) {
    return isEn
      ? 'Harlem Swing Era · Savoy Ballroom Lindy Hop & Broadway Jazz'
      : '哈莱姆摇摆时代 · Savoy 舞厅 Lindy Hop 与百老汇爵士';
  }
  if (year < 1966) {
    return isEn
      ? 'NYC Palladium Mambo & British Ballroom Latin codification'
      : '纽约 Palladium Mambo 与英国国标拉丁分岔';
  }
  if (year < 1973) {
    return isEn
      ? '1966 Two Boogaloos · LA Locking & underground clubs ignite'
      : '1966 双城同名 Boogaloo · 洛杉矶 Locking 与地下俱乐部';
  }
  if (year < 1981) {
    return isEn
      ? 'Bronx Breaking & California Popping / Funk explode side by side'
      : '布朗克斯 Breaking 与加州 Popping / Funk 双线爆发';
  }
  if (year < 2000) {
    return isEn
      ? 'Chicago Warehouse → NYC House, UK Rave & K-pop choreography'
      : '芝加哥 Warehouse → 纽约 House、英国 Rave 与韩国 K-pop';
  }
  return isEn
    ? 'Global Fusion · Bachata Sensual, Afrobeats & Urban → Choreography'
    : '全球融合 · Bachata Sensual、Afrobeats 与 Urban → Choreography';
}

const REGION_PRESETS: ReadonlyArray<{
  id: string;
  labelKey: UiKey;
  pov: { lat: number; lng: number; altitude: number };
}> = [
  { id: 'global', labelKey: 'region.global', pov: { lat: 24, lng: -58, altitude: 2.15 } },
  { id: 'north-america', labelKey: 'region.northAmerica', pov: { lat: 37.5, lng: -95, altitude: 1.05 } },
  { id: 'caribbean', labelKey: 'region.caribbean', pov: { lat: 20.5, lng: -76, altitude: 0.72 } },
  { id: 'africa-sa', labelKey: 'region.africaSouthAmerica', pov: { lat: 0, lng: -24, altitude: 1.75 } },
  { id: 'eurasia', labelKey: 'region.europeAsia', pov: { lat: 43, lng: 60, altitude: 1.85 } },
];

const FLAGSHIP_MUSIC_CONFIG: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'afro-cuban-percussion', label: 'Afro-Cuban' },
  { id: 'clave-son-salsa', label: 'Clave / Salsa' },
  { id: 'funk', label: 'Funk' },
  { id: 'hiphop-music', label: 'Hip-hop' },
  { id: 'disco', label: 'Disco' },
  { id: 'house-music', label: 'House' },
  { id: 'reggae-dancehall', label: 'Dancehall' },
  { id: 'bachata-music', label: 'Bachata' },
];

const ERA_BOOKMARKS: Array<{ labelKey: UiKey; year: number | null; mode: TimeMode }> = [
  { labelKey: 'globe.eraAll', year: null, mode: 'all' },
  { labelKey: 'globe.era1910', year: 1910, mode: 'cumulative' },
  { labelKey: 'globe.era1947', year: 1947, mode: 'cumulative' },
  { labelKey: 'globe.era1973', year: 1973, mode: 'cumulative' },
  { labelKey: 'globe.era1976', year: 1976, mode: 'cumulative' },
  { labelKey: 'globe.era1988', year: 1988, mode: 'cumulative' },
];

const EDGE_COLOR_MAP: Record<EdgeKind, string> = {
  lineage: '#F4F1EA',
  move_dna: '#C084FC',
  contrast: '#FB923C',
  venue_overlap: '#34D399',
  influence: '#60A5FA',
  terminology: '#94A3B8',
};

const EDGE_FILTER_ITEMS: Array<{ kind: EdgeKind; labelKey: UiKey }> = [
  { kind: 'lineage', labelKey: 'edge.lineageShort' },
  { kind: 'influence', labelKey: 'edge.influenceShort' },
  { kind: 'move_dna', labelKey: 'edge.move_dnaShort' },
  { kind: 'venue_overlap', labelKey: 'edge.venue_overlapShort' },
  { kind: 'contrast', labelKey: 'edge.contrastShort' },
];

const DEFAULT_ENABLED_EDGE_KINDS: EdgeKind[] = [
  'lineage',
  'influence',
  'move_dna',
  'venue_overlap',
  'contrast',
  'terminology',
];

const SEARCH_KIND_META: Record<
  SearchResultKind,
  { labelKey: UiKey; bg: string; border: string; color: string }
> = {
  city: {
    labelKey: 'globe.typeCity',
    bg: 'rgba(232, 176, 75, 0.14)',
    border: 'rgba(232, 176, 75, 0.36)',
    color: '#FDE68A',
  },
  style: {
    labelKey: 'globe.typeStyle',
    bg: 'rgba(96, 165, 250, 0.14)',
    border: 'rgba(96, 165, 250, 0.36)',
    color: '#BFDBFE',
  },
  pioneer: {
    labelKey: 'globe.typePioneer',
    bg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.36)',
    color: '#A7F3D0',
  },
  music: {
    labelKey: 'globe.typeMusic',
    bg: 'rgba(244, 114, 182, 0.14)',
    border: 'rgba(244, 114, 182, 0.36)',
    color: '#FBCFE8',
  },
  move: {
    labelKey: 'globe.typeMove',
    bg: 'rgba(192, 132, 252, 0.14)',
    border: 'rgba(192, 132, 252, 0.36)',
    color: '#E9D5FF',
  },
};

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const CLUSTER_SEARCH_ALIASES: Record<string, string[]> = {
  'nyc-manhattan': ['new york', 'nyc', '纽约', '曼哈顿'],
  'nyc-harlem': ['new york', 'nyc', '纽约', '哈莱姆'],
  'nyc-bronx': ['new york', 'nyc', '纽约', '布朗克斯'],
  'nyc-brooklyn': ['new york', 'nyc', '纽约', '布鲁克林'],
  'los-angeles': ['la', 'los angeles', '洛杉矶'],
  'sf-oakland': ['bay area', 'oakland', '奥克兰', '湾区'],
  'germany-udc': ['wangen', 'germany', 'udc', '德国', '旺根'],
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCountryFeatures(): object[] {
  const topo = countriesTopo as unknown as Parameters<typeof topojson.feature>[0] & {
    objects: { countries: Parameters<typeof topojson.feature>[1] };
  };
  const collection = topojson.feature(topo, topo.objects.countries) as unknown as {
    features?: object[];
  };
  return Array.isArray(collection?.features) ? collection.features : [];
}

function buildUsStatePaths(): BorderPath[] {
  const topo = usStatesTopo as unknown as Parameters<typeof topojson.mesh>[0] & {
    objects: { states: Parameters<typeof topojson.mesh>[1] };
  };
  const mesh = topojson.mesh(topo, topo.objects.states, (a, b) => a !== b) as unknown as {
    type?: string;
    coordinates?: unknown[];
  };
  if (!mesh || !Array.isArray(mesh.coordinates)) return [];

  const toBorderPath = (line: unknown): BorderPath | null => {
    if (!Array.isArray(line) || line.length < 2) return null;
    const points: Array<{ lat: number; lng: number }> = [];
    for (const pt of line) {
      if (Array.isArray(pt) && pt.length >= 2 && typeof pt[0] === 'number' && typeof pt[1] === 'number') {
        points.push({ lng: pt[0], lat: pt[1] });
      }
    }
    return points.length >= 2 ? { points } : null;
  };

  if (mesh.type === 'LineString') {
    const p = toBorderPath(mesh.coordinates);
    return p ? [p] : [];
  }
  const paths: BorderPath[] = [];
  for (const line of mesh.coordinates) {
    const p = toBorderPath(line);
    if (p) paths.push(p);
  }
  return paths;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(232,176,75,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function focusEquals(a: GlobeFocus | null, b: GlobeFocus | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.type !== b.type) return false;
  switch (a.type) {
    case 'city':
      return b.type === 'city' && a.clusterId === b.clusterId;
    case 'style':
      return b.type === 'style' && a.styleId === b.styleId;
    case 'music':
      return b.type === 'music' && a.musicId === b.musicId;
    case 'pioneer':
      return b.type === 'pioneer' && a.pioneerId === b.pioneerId;
    case 'move':
      return b.type === 'move' && a.moveId === b.moveId;
  }
}

function computeGeoCentroid(coords: Array<{ lat: number; lng: number }>): { lat: number; lng: number } | null {
  if (coords.length === 0) return null;
  if (coords.length === 1) return coords[0];
  let sumLat = 0;
  let sumSinLng = 0;
  let sumCosLng = 0;
  for (const c of coords) {
    sumLat += c.lat;
    const rad = (c.lng * Math.PI) / 180;
    sumSinLng += Math.sin(rad);
    sumCosLng += Math.cos(rad);
  }
  const avgLat = sumLat / coords.length;
  const avgLng = (Math.atan2(sumSinLng / coords.length, sumCosLng / coords.length) * 180) / Math.PI;
  return { lat: avgLat, lng: avgLng };
}

function labelsPracticallyEqual(a: LabelPlaced[], b: LabelPlaced[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const la = a[i];
    const lb = b[i];
    if (
      la.id !== lb.id ||
      la.displaced !== lb.displaced ||
      Math.abs(la.x - lb.x) > 0.5 ||
      Math.abs(la.y - lb.y) > 0.5 ||
      Math.abs(la.anchorX - lb.anchorX) > 0.5 ||
      Math.abs(la.anchorY - lb.anchorY) > 0.5
    ) {
      return false;
    }
  }
  return true;
}

export const GlobeAtlas: React.FC<GlobeAtlasProps> = ({
  data,
  selectedStyleId,
  highlightStyleIds,
  onSelectStyle,
  onOpenMove,
  groovePlayer,
}) => {
  const { isEn, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<GlobeInstance | null>(null);

  const shouldRunIntro = useMemo(() => {
    if (hasAutoPlayedIntro) return false;
    if (selectedStyleId || (highlightStyleIds && highlightStyleIds.length > 0)) return false;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return false;
    }
    return true;
    // Only evaluate once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [timeMode, setTimeMode] = useState<TimeMode>(() =>
    shouldRunIntro ? 'cumulative' : 'all',
  );
  const [activeYear, setActiveYear] = useState<number | null>(() =>
    shouldRunIntro ? MIN_YEAR : null,
  );
  const [isPlayingTime, setIsPlayingTime] = useState(false);
  const [isIntroPlaying, setIsIntroPlaying] = useState(false);
  const [showEntryHooks, setShowEntryHooks] = useState(false);
  const [activeHookId, setActiveHookId] = useState<EntryHookId | null>(null);
  const isIntroPlaybackRef = useRef(shouldRunIntro);
  const [activeRegionId, setActiveRegionId] = useState<string>('global');
  const [enabledEdgeKinds, setEnabledEdgeKinds] = useState<Set<EdgeKind>>(
    () => new Set<EdgeKind>(DEFAULT_ENABLED_EDGE_KINDS),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [activeSearchIdx, setActiveSearchIdx] = useState(-1);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Unified Focus & Detail Sheet state
  const [focus, setFocus] = useState<GlobeFocus | null>(null);
  const [focusHistory, setFocusHistory] = useState<GlobeFocus[]>([]);
  const [detailSheet, setDetailSheet] = useState<{
    mode: Exclude<DetailSheetMode, null>;
    styleId: string;
  } | null>(null);

  // Screen-space label engine state
  const [placedLabels, setPlacedLabels] = useState<LabelPlaced[]>([]);
  const [focusAnchor, setFocusAnchor] = useState<{ x: number; y: number } | null>(null);
  const [hoveredCityId, setHoveredCityId] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const desktopHudRef = useRef<HTMLDivElement | null>(null);
  const mobileHudRef = useRef<HTMLDivElement | null>(null);
  const [topHudBottom, setTopHudBottom] = useState<number>(0);

  // Lookup maps
  const familyById = useMemo(
    () => new Map(data.families.map((f) => [f.id, f])),
    [data.families],
  );
  const styleById = useMemo(
    () => new Map(data.styles.map((s) => [s.id, s])),
    [data.styles],
  );
  const musicById = useMemo(
    () => new Map<string, MusicBar>(data.music.map((m) => [m.id, m])),
    [data.music],
  );
  const pioneerById = useMemo(
    () => new Map<string, PioneerProfile>((data.pioneers ?? []).map((p) => [p.id, p])),
    [data.pioneers],
  );
  const moveById = useMemo(
    () => new Map<string, MoveDNA>((data.moves ?? []).map((m) => [m.id, m])),
    [data.moves],
  );
  const externalHighlightSet = useMemo(() => new Set(highlightStyleIds ?? []), [highlightStyleIds]);

  const flagshipMusic = useMemo(() => {
    const out: Array<{ id: string; label: string; music: MusicBar }> = [];
    for (const cfg of FLAGSHIP_MUSIC_CONFIG) {
      const m = musicById.get(cfg.id);
      if (m) out.push({ id: cfg.id, label: cfg.label, music: m });
    }
    return out;
  }, [musicById]);

  const stylesWithGeo = useMemo(
    () =>
      data.styles.filter((s) =>
        Boolean(s.geo && typeof s.geo.lat === 'number' && typeof s.geo.lng === 'number'),
      ),
    [data.styles],
  );

  // Static map of all city clusters (independent of time filter, used for lookups & centroids)
  const allCityCoordsById = useMemo(() => {
    const map = new Map<string, { clusterId: string; city: string; country: string; lat: number; lng: number }>();
    for (const s of stylesWithGeo) {
      const geo = s.geo!;
      if (!map.has(geo.clusterId)) {
        map.set(geo.clusterId, {
          clusterId: geo.clusterId,
          city: geo.city,
          country: geo.country,
          lat: geo.lat,
          lng: geo.lng,
        });
      }
    }
    return map;
  }, [stylesWithGeo]);

  // Static topojson geometry computed once
  const countryFeatures = useMemo(() => buildCountryFeatures(), []);
  const usStatePaths = useMemo(() => buildUsStatePaths(), []);

  // Viewport safe bounds for collision resolver and radial constellation
  const bounds = useMemo<ViewportBounds>(() => {
    const isMobile = viewportSize.w < 640;
    const fallbackTopPad = isMobile ? 96 : 112;
    const topPad =
      topHudBottom > 0
        ? Math.min(Math.max(fallbackTopPad, topHudBottom), Math.max(fallbackTopPad, Math.floor(viewportSize.h * 0.45)))
        : fallbackTopPad;
    return {
      width: viewportSize.w,
      height: viewportSize.h,
      topPad,
      bottomPad: isMobile ? 64 : 146,
      leftPad: isMobile ? 10 : 16,
      rightPad: isMobile ? 10 : 16,
    };
  }, [viewportSize, topHudBottom]);

  const maxYear = useMemo(
    () => Math.max(DEFAULT_MAX_YEAR, ...data.styles.map((s) => s.year)),
    [data.styles],
  );

  // Visible styles given time scrubber (unified rule shared across Globe)
  const visibleStyles = useMemo(
    () => stylesWithGeo.filter((s) => isStyleVisibleAtTime(s.year, timeMode, activeYear)),
    [stylesWithGeo, timeMode, activeYear],
  );

  const visibleStyleIdSet = useMemo(
    () => new Set(visibleStyles.map((s) => s.id)),
    [visibleStyles],
  );

  // Helper: get all style IDs associated with a pioneer (forward + reverse lookup)
  const getPioneerStyleIds = useCallback(
    (pioneerId: string): string[] => {
      const p = pioneerById.get(pioneerId);
      const ids = new Set<string>(p?.styleIds ?? []);
      for (const s of stylesWithGeo) {
        if ((s.pioneerIds ?? []).includes(pioneerId)) {
          ids.add(s.id);
        }
      }
      return Array.from(ids);
    },
    [pioneerById, stylesWithGeo],
  );

  // Compute active matching styleIds & clusterIds dynamically from focus or entry hook
  const { activeMatchStyleIds, activeMatchClusterIds, hubClusterId } = useMemo(() => {
    const styleIds = new Set<string>();
    const clusterIds = new Set<string>();
    let hubId: string | null = null;

    if (!focus) {
      if (activeHookId) {
        for (const sid of ENTRY_HOOK_CONFIG[activeHookId].styleIds) {
          if (!visibleStyleIdSet.has(sid)) continue;
          styleIds.add(sid);
          const st = styleById.get(sid);
          if (st?.geo?.clusterId) clusterIds.add(st.geo.clusterId);
        }
      }
      return { activeMatchStyleIds: styleIds, activeMatchClusterIds: clusterIds, hubClusterId: hubId };
    }

    if (focus.type === 'city') {
      hubId = focus.clusterId;
      clusterIds.add(focus.clusterId);
      for (const s of visibleStyles) {
        if (s.geo?.clusterId === focus.clusterId) {
          styleIds.add(s.id);
        }
      }
    } else if (focus.type === 'style') {
      const st = styleById.get(focus.styleId);
      styleIds.add(focus.styleId);
      if (st?.geo?.clusterId) {
        hubId = st.geo.clusterId;
        clusterIds.add(st.geo.clusterId);
      }
    } else if (focus.type === 'music') {
      for (const s of visibleStyles) {
        if ((s.musicIds ?? []).includes(focus.musicId)) {
          styleIds.add(s.id);
          if (s.geo?.clusterId) clusterIds.add(s.geo.clusterId);
        }
      }
    } else if (focus.type === 'pioneer') {
      const pids = getPioneerStyleIds(focus.pioneerId);
      for (const sid of pids) {
        if (!visibleStyleIdSet.has(sid)) continue;
        styleIds.add(sid);
        const st = styleById.get(sid);
        if (st?.geo?.clusterId) clusterIds.add(st.geo.clusterId);
      }
    } else if (focus.type === 'move') {
      const mv = moveById.get(focus.moveId);
      for (const sid of mv?.styleIds ?? []) {
        if (!visibleStyleIdSet.has(sid)) continue;
        styleIds.add(sid);
        const st = styleById.get(sid);
        if (st?.geo?.clusterId) clusterIds.add(st.geo.clusterId);
      }
    }

    return {
      activeMatchStyleIds: styleIds,
      activeMatchClusterIds: clusterIds,
      hubClusterId: hubId,
    };
  }, [focus, activeHookId, visibleStyles, visibleStyleIdSet, styleById, getPioneerStyleIds, moveById]);

  const hasReverseFocusDimming = Boolean(
    activeHookId ||
      (focus &&
        (focus.type === 'city' ||
          focus.type === 'music' ||
          focus.type === 'pioneer' ||
          focus.type === 'move' ||
          focus.type === 'style')),
  );

  // Aggregate visible styles by clusterId
  const clusters = useMemo<CityCluster[]>(() => {
    const map = new Map<string, StyleNode[]>();
    for (const s of visibleStyles) {
      const cid = s.geo?.clusterId;
      if (!cid) continue;
      const list = map.get(cid);
      if (list) list.push(s);
      else map.set(cid, [s]);
    }

    const result: CityCluster[] = [];
    for (const [clusterId, styles] of map.entries()) {
      const sorted = [...styles].sort((a, b) => a.year - b.year);
      const focusedInCluster =
        focus?.type === 'style' ? sorted.find((s) => s.id === focus.styleId) : undefined;
      const matchedInCluster = activeMatchStyleIds.size
        ? sorted.find((s) => activeMatchStyleIds.has(s.id))
        : undefined;
      const leadStyle = focusedInCluster ?? matchedInCluster ?? sorted[0];
      const geo = leadStyle.geo!;
      const color = familyById.get(leadStyle.family)?.color ?? '#E8B04B';
      const hasBirthPulse =
        activeYear !== null &&
        timeMode !== 'all' &&
        sorted.some((s) => Math.abs(s.year - activeYear) <= 5);

      const isSelected = activeMatchClusterIds.has(clusterId);
      const isHighlighted = sorted.some((s) => externalHighlightSet.has(s.id));
      const isHub = clusterId === hubClusterId;
      const isDimmed = hasReverseFocusDimming && !isSelected;

      result.push({
        clusterId,
        city: geo.city,
        country: geo.country,
        lat: geo.lat,
        lng: geo.lng,
        styles: sorted,
        leadStyle,
        color,
        count: sorted.length,
        hasBirthPulse,
        isSelected,
        isHighlighted,
        isHub,
        isDimmed,
      });
    }
    return result;
  }, [
    visibleStyles,
    focus,
    activeMatchStyleIds,
    activeMatchClusterIds,
    hubClusterId,
    hasReverseFocusDimming,
    familyById,
    activeYear,
    timeMode,
    externalHighlightSet,
  ]);

  const clusterById = useMemo(
    () => new Map(clusters.map((c) => [c.clusterId, c])),
    [clusters],
  );

  // Pulsing rings for matching cities OR cities born near activeYear
  const rings = useMemo(() => {
    return clusters.filter((c) => c.isSelected || c.isHighlighted || c.hasBirthPulse);
  }, [clusters]);

  // Cross-cluster arcs
  const arcs = useMemo<GlobeArcDatum[]>(() => {
    const hasFocus = Boolean(focus) || Boolean(activeHookId);
    const items: GlobeArcDatum[] = [];
    for (const edge of data.edges ?? []) {
      if (!enabledEdgeKinds.has(edge.kind)) continue;
      if (!visibleStyleIdSet.has(edge.source) || !visibleStyleIdSet.has(edge.target)) continue;
      const src = styleById.get(edge.source);
      const tgt = styleById.get(edge.target);
      if (!src?.geo || !tgt?.geo) continue;
      if (src.geo.clusterId === tgt.geo.clusterId) continue;

      let isActive = false;
      if (focus?.type === 'style') {
        isActive = edge.source === focus.styleId || edge.target === focus.styleId;
      } else if (focus?.type === 'city') {
        isActive =
          src.geo.clusterId === focus.clusterId || tgt.geo.clusterId === focus.clusterId;
      } else if (focus) {
        isActive =
          activeMatchStyleIds.has(edge.source) || activeMatchStyleIds.has(edge.target);
      } else if (activeHookId) {
        isActive =
          activeMatchStyleIds.has(edge.source) && activeMatchStyleIds.has(edge.target);
      }

      const isDimmed = hasFocus && !isActive;
      const baseColor = EDGE_COLOR_MAP[edge.kind] ?? '#60A5FA';
      const directed = isDirectionalEdge(edge);

      items.push({
        id: edge.id,
        edge,
        startLat: src.geo.lat,
        startLng: src.geo.lng,
        endLat: tgt.geo.lat,
        endLng: tgt.geo.lng,
        color: isDimmed
          ? hexToRgba(baseColor, 0.06)
          : isActive
            ? directed
              ? [hexToRgba(baseColor, 0.42), hexToRgba(baseColor, 0.88)]
              : [hexToRgba(baseColor, 0.68), hexToRgba(baseColor, 0.68)]
            : [hexToRgba(baseColor, 0.1), hexToRgba(baseColor, 0.26)],
        label: `${src.geo.city} (${src.title}) ${directed ? '→' : '↔'} ${tgt.geo.city} (${tgt.title})`,
        isActive,
        isDimmed,
      });
    }
    return items;
  }, [data.edges, enabledEdgeKinds, visibleStyleIdSet, styleById, focus, activeHookId, activeMatchStyleIds]);

  // Anchor coordinates for GlobeRadialConstellation
  const focusAnchorCoords = useMemo<{ lat: number; lng: number } | null>(() => {
    if (!focus) return null;
    if (focus.type === 'city') {
      const c = clusterById.get(focus.clusterId) ?? allCityCoordsById.get(focus.clusterId);
      return c ? { lat: c.lat, lng: c.lng } : null;
    }
    if (focus.type === 'style') {
      const st = styleById.get(focus.styleId);
      return st?.geo ? { lat: st.geo.lat, lng: st.geo.lng } : null;
    }
    if (focus.type === 'pioneer') {
      const pids = getPioneerStyleIds(focus.pioneerId);
      const firstVisible = pids.find((id) => visibleStyleIdSet.has(id) && styleById.get(id)?.geo);
      const fallback = pids.find((id) => styleById.get(id)?.geo);
      const chosen = styleById.get(firstVisible ?? fallback ?? '');
      return chosen?.geo ? { lat: chosen.geo.lat, lng: chosen.geo.lng } : null;
    }
    // music & move dock cleanly at top-center
    return null;
  }, [focus, clusterById, allCityCoordsById, styleById, getPioneerStyleIds, visibleStyleIdSet]);

  // Refs bridging live state into Globe & rAF listeners
  const clustersRef = useRef(clusters);
  clustersRef.current = clusters;
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;
  const hubClusterIdRef = useRef(hubClusterId);
  hubClusterIdRef.current = hubClusterId;
  const focusAnchorCoordsRef = useRef(focusAnchorCoords);
  focusAnchorCoordsRef.current = focusAnchorCoords;
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const detailSheetRef = useRef(detailSheet);
  detailSheetRef.current = detailSheet;
  const styleByIdRef = useRef(styleById);
  styleByIdRef.current = styleById;
  const isEnRef = useRef(isEn);
  isEnRef.current = isEn;
  const tRef = useRef(t);
  tRef.current = t;
  const lastNotifiedStyleIdRef = useRef<string | null>(null);
  const selectedStyleIdRef = useRef(selectedStyleId);
  selectedStyleIdRef.current = selectedStyleId;

  const syncRafRef = useRef<number | null>(null);
  const flyAnimRafRef = useRef<number | null>(null);

  // Core zero-overlap projection + collision sync
  const syncOverlayRef = useRef<() => void>(() => {});
  syncOverlayRef.current = () => {
    const globe = globeRef.current;
    if (!globe) return;

    const pov = globe.pointOfView();
    if (!pov || !Number.isFinite(pov.lat) || !Number.isFinite(pov.lng)) return;

    const curBounds = boundsRef.current;
    const curClusters = clustersRef.current;
    const curHubId = hubClusterIdRef.current;
    const curIsEn = isEnRef.current;
    const isMobileViewport = curBounds.width < 640;

    const camAlt = Math.max(0.25, typeof pov.altitude === 'number' ? pov.altitude : 1.8);
    const labelMinDot = Math.max(0.14, Math.min(0.62, 1 / (1 + camAlt) - 0.04));
    const focusMinDot = Math.max(0.06, labelMinDot - 0.08);

    const inputs: LabelInput[] = [];
    for (const c of curClusters) {
      if (!isPointVisibleOnGlobe(c.lat, c.lng, pov.lat, pov.lng, labelMinDot)) {
        continue;
      }
      const coords = globe.getScreenCoords(c.lat, c.lng, 0.02);
      if (!coords || !Number.isFinite(coords.x) || !Number.isFinite(coords.y)) {
        continue;
      }
      if (
        coords.x < -80 ||
        coords.x > curBounds.width + 80 ||
        coords.y < -80 ||
        coords.y > curBounds.height + 80
      ) {
        continue;
      }
      const cachedLabel = cityLabelCacheRef.current.get(c.clusterId);
      const primary = cachedLabel?.primary ?? c.city;
      const secondary = cachedLabel?.secondary ?? '';
      const width =
        (cachedLabel?.baseWidth ?? primary.length * (curIsEn ? 6.4 : 11)) +
        (c.count > 1 ? 36 : 20);
      const height = cachedLabel?.height ?? (secondary ? 30 : 22);
      const isHub = c.clusterId === curHubId;
      const priority =
        isHub || c.isSelected || c.isHighlighted
          ? 100
          : c.count > 1
            ? 10 + c.count
            : 5;

      inputs.push({
        id: c.clusterId,
        anchorX: coords.x,
        anchorY: coords.y,
        width,
        height,
        priority,
        pinned: isHub,
      });
    }

    // Cap mobile label density to top 12 highest-priority visible cities
    const finalInputs = isMobileViewport && inputs.length > 12
      ? [...inputs].sort((a, b) => b.priority - a.priority).slice(0, 12)
      : inputs;

    const nextPlaced = resolveLabelCollisions(finalInputs, curBounds, {
      padX: 8,
      padY: 6,
      iterations: 22,
    });
    setPlacedLabels((prev) => (labelsPracticallyEqual(prev, nextPlaced) ? prev : nextPlaced));

    // Compute live screen anchor for GlobeRadialConstellation
    const targetCoords = focusAnchorCoordsRef.current;
    if (!targetCoords) {
      setFocusAnchor((prev) => (prev === null ? prev : null));
    } else if (!isPointVisibleOnGlobe(targetCoords.lat, targetCoords.lng, pov.lat, pov.lng, focusMinDot)) {
      setFocusAnchor((prev) => (prev === null ? prev : null));
    } else {
      const anchor = globe.getScreenCoords(targetCoords.lat, targetCoords.lng, 0.025);
      if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) {
        setFocusAnchor((prev) => (prev === null ? prev : null));
      } else {
        setFocusAnchor((prev) => {
          if (prev && Math.abs(prev.x - anchor.x) <= 0.5 && Math.abs(prev.y - anchor.y) <= 0.5) {
            return prev;
          }
          return { x: anchor.x, y: anchor.y };
        });
      }
    }
  };

  // Precompute parsed city label text & estimated width once per data/language change
  const cityLabelCache = useMemo(() => {
    const map = new Map<string, { primary: string; secondary: string; baseWidth: number; height: number }>();
    for (const c of allCityCoordsById.values()) {
      const { primary, secondary } = parseCityLabel(c.city, isEn);
      const baseWidth = Math.max(
        isEn ? primary.length * 6.4 : primary.length * 11,
        secondary.length * 6.2,
      );
      map.set(c.clusterId, { primary, secondary, baseWidth, height: secondary ? 30 : 22 });
    }
    return map;
  }, [allCityCoordsById, isEn]);

  const cityLabelCacheRef = useRef(cityLabelCache);
  cityLabelCacheRef.current = cityLabelCache;

  const scheduleSyncRef = useRef<() => void>(() => {});
  scheduleSyncRef.current = () => {
    if (syncRafRef.current !== null) return;
    syncRafRef.current = window.requestAnimationFrame(() => {
      syncRafRef.current = null;
      syncOverlayRef.current();
    });
  };

  const startFollowLoop = useCallback((durationMs: number) => {
    if (flyAnimRafRef.current !== null) {
      window.cancelAnimationFrame(flyAnimRafRef.current);
      flyAnimRafRef.current = null;
    }
    const start = performance.now();
    const total = Math.max(200, durationMs + 120);
    const tick = (now: number) => {
      scheduleSyncRef.current();
      if (now - start < total) {
        flyAnimRafRef.current = window.requestAnimationFrame(tick);
      } else {
        flyAnimRafRef.current = null;
      }
    };
    flyAnimRafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const flyToPov = useCallback(
    (pov: { lat: number; lng: number; altitude: number }, durationMs: number) => {
      globeRef.current?.pointOfView(pov, durationMs);
      startFollowLoop(durationMs);
    },
    [startFollowLoop],
  );

  // Ensure a style's year is visible under current time scrubber (reuses unified visibility logic)
  const ensureStyleYearVisible = useCallback(
    (style: StyleNode) => {
      if (isStyleVisibleAtTime(style.year, timeMode, activeYear)) {
        return;
      }
      if (timeMode === 'cumulative' && activeYear !== null && style.year > activeYear) {
        setActiveYear(Math.max(MIN_YEAR, style.year));
      } else if (timeMode === 'window') {
        setTimeMode('all');
        setActiveYear(null);
      }
    },
    [timeMode, activeYear],
  );

  // Unified bidirectional focus navigation
  const navigateFocus = useCallback(
    (next: GlobeFocus, pushHistory = true) => {
      isIntroPlaybackRef.current = false;
      setIsIntroPlaying(false);
      setIsPlayingTime(false);
      setShowEntryHooks(false);
      setActiveHookId(null);
      const prev = focusRef.current;

      if (pushHistory && prev && !focusEquals(prev, next)) {
        setFocusHistory((hist) => [...hist.slice(-5), prev]);
      }

      setFocus(next);
      setDetailSheet(null);

      // Compute current clusterId (if focused on city or style) so we avoid redundant camera flights
      let prevClusterId: string | null = null;
      if (prev?.type === 'city') prevClusterId = prev.clusterId;
      else if (prev?.type === 'style') {
        prevClusterId = styleById.get(prev.styleId)?.geo?.clusterId ?? null;
      }

      if (next.type === 'city') {
        if (selectedStyleIdRef.current !== null) onSelectStyle(null);
        // Ensure at least one style in this city is visible under the active time filter
        const hasVisibleInCity = stylesWithGeo.some(
          (s) => s.geo?.clusterId === next.clusterId && visibleStyleIdSet.has(s.id),
        );
        if (!hasVisibleInCity && timeMode !== 'all') {
          setTimeMode('all');
          setActiveYear(null);
        }
        const c = clusterById.get(next.clusterId) ?? allCityCoordsById.get(next.clusterId);
        if (c) {
          flyToPov({ lat: c.lat, lng: c.lng, altitude: 0.72 }, 850);
        }
        return;
      }

      if (next.type === 'style') {
        const st = styleById.get(next.styleId);
        if (st) ensureStyleYearVisible(st);
        lastNotifiedStyleIdRef.current = next.styleId;
        if (selectedStyleIdRef.current !== next.styleId) onSelectStyle(next.styleId);

        const nextClusterId = st?.geo?.clusterId ?? null;
        if (st?.geo && nextClusterId !== prevClusterId) {
          flyToPov({ lat: st.geo.lat, lng: st.geo.lng, altitude: 0.78 }, 850);
        } else {
          scheduleSyncRef.current();
        }
        return;
      }

      if (next.type === 'pioneer') {
        if (selectedStyleIdRef.current !== null) onSelectStyle(null);
        const pids = getPioneerStyleIds(next.pioneerId);
        const firstVisible = pids.find((id) => visibleStyleIdSet.has(id) && styleById.get(id)?.geo);
        const fallback = pids.find((id) => styleById.get(id)?.geo);
        const chosen = styleById.get(firstVisible ?? fallback ?? '');
        if (chosen?.geo) {
          ensureStyleYearVisible(chosen);
          flyToPov({ lat: chosen.geo.lat, lng: chosen.geo.lng, altitude: 0.85 }, 850);
        }
        return;
      }

      if (next.type === 'music') {
        if (selectedStyleIdRef.current !== null) onSelectStyle(null);
        const pts: Array<{ lat: number; lng: number }> = [];
        const seen = new Set<string>();
        for (const s of stylesWithGeo) {
          if ((s.musicIds ?? []).includes(next.musicId) && s.geo && !seen.has(s.geo.clusterId)) {
            seen.add(s.geo.clusterId);
            pts.push({ lat: s.geo.lat, lng: s.geo.lng });
          }
        }
        const center = computeGeoCentroid(pts);
        if (center) {
          flyToPov({ lat: center.lat, lng: center.lng, altitude: 1.55 }, 900);
        }
        return;
      }

      if (next.type === 'move') {
        const mv = moveById.get(next.moveId);
        const pts: Array<{ lat: number; lng: number }> = [];
        const seen = new Set<string>();
        for (const sid of mv?.styleIds ?? []) {
          const st = styleById.get(sid);
          if (st?.geo && !seen.has(st.geo.clusterId)) {
            seen.add(st.geo.clusterId);
            pts.push({ lat: st.geo.lat, lng: st.geo.lng });
          }
        }
        const center = computeGeoCentroid(pts);
        if (center) {
          flyToPov({ lat: center.lat, lng: center.lng, altitude: 1.55 }, 900);
        }
      }
    },
    [
      allCityCoordsById,
      clusterById,
      ensureStyleYearVisible,
      flyToPov,
      getPioneerStyleIds,
      moveById,
      onSelectStyle,
      styleById,
      stylesWithGeo,
      visibleStyleIdSet,
    ],
  );

  const handleClearFocus = useCallback(() => {
    setDetailSheet(null);
    setFocus(null);
    setFocusHistory([]);
    setFocusAnchor(null);
    lastNotifiedStyleIdRef.current = null;
    onSelectStyle(null);
  }, [onSelectStyle]);

  const handleGoBackFocus = useCallback(() => {
    setFocusHistory((hist) => {
      if (hist.length === 0) {
        setDetailSheet(null);
        setFocus(null);
        lastNotifiedStyleIdRef.current = null;
        onSelectStyle(null);
        return [];
      }
      const prev = hist[hist.length - 1];
      navigateFocus(prev, false);
      return hist.slice(0, -1);
    });
  }, [navigateFocus, onSelectStyle]);

  const navigateFocusRef = useRef(navigateFocus);
  navigateFocusRef.current = navigateFocus;
  const handleClearFocusRef = useRef(handleClearFocus);
  handleClearFocusRef.current = handleClearFocus;

  // Sync external selectedStyleId prop cleanly (including clearing focus when Back navigates to #globe)
  useEffect(() => {
    if (!selectedStyleId) {
      lastNotifiedStyleIdRef.current = null;
      if (focusRef.current?.type === 'style') {
        setDetailSheet(null);
        setFocus(null);
        setFocusAnchor(null);
      }
      return;
    }
    if (selectedStyleId === lastNotifiedStyleIdRef.current) return;
    lastNotifiedStyleIdRef.current = selectedStyleId;

    const currentFocus = focusRef.current;
    if (currentFocus?.type === 'style' && currentFocus.styleId === selectedStyleId) return;

    const st = styleById.get(selectedStyleId);
    if (st) {
      navigateFocus({ type: 'style', styleId: selectedStyleId }, true);
    }
  }, [selectedStyleId, styleById, navigateFocus]);

  // Unified top-down Escape priority inside Globe (modals using useDialogFocus intercept in capture phase)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (detailSheet) {
        if (detailSheet.mode !== 'video') {
          e.preventDefault();
          setDetailSheet(null);
        }
        return;
      }
      if (isSearchFocused) {
        e.preventDefault();
        setIsSearchFocused(false);
        return;
      }
      if (focus) {
        e.preventDefault();
        handleClearFocusRef.current();
        return;
      }
      if (showEntryHooks) {
        e.preventDefault();
        setShowEntryHooks(false);
        return;
      }
      if (activeHookId) {
        e.preventDefault();
        setActiveHookId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailSheet, focus, isSearchFocused, showEntryHooks, activeHookId]);

  // Multi-Entity Search (all 5 types: city / style / pioneer / music / move)
  const searchResults = useMemo<SearchResultItem[]>(() => {
    const q = normalizeSearchText(searchQuery.trim());
    if (!q) return [];
    const hits: SearchResultItem[] = [];

    // 1. Cities (with diacritic normalization & common aliases)
    const seenCities = new Set<string>();
    for (const c of allCityCoordsById.values()) {
      if (seenCities.has(c.clusterId)) continue;
      seenCities.add(c.clusterId);
      const cityNorm = normalizeSearchText(c.city);
      const countryNorm = normalizeSearchText(c.country);
      const aliases = (CLUSTER_SEARCH_ALIASES[c.clusterId] ?? []).map(normalizeSearchText);
      let score = 0;
      if (cityNorm.includes(q)) score += 7;
      if (aliases.some((al) => al === q || (q.length >= 2 && al.includes(q)))) score += 6;
      if (countryNorm.includes(q)) score += 3;
      if (score > 0) {
        const count = stylesWithGeo.filter((s) => s.geo?.clusterId === c.clusterId).length;
        hits.push({
          key: `city:${c.clusterId}`,
          kind: 'city',
          title: c.city,
          subtitle: `${c.country} · ${t('globe.stylesCount', { count })}`,
          accentColor: '#E8B04B',
          focus: { type: 'city', clusterId: c.clusterId },
          score,
        });
      }
    }

    // 2. Styles (including raw style.pioneers list so unprofiled figures remain searchable)
    for (const s of stylesWithGeo) {
      const titleNorm = normalizeSearchText(s.title);
      const subtitleNorm = normalizeSearchText(s.subtitle ?? '');
      const venueNorm = normalizeSearchText(s.geo?.venue ?? '');
      const rawPioneersNorm = normalizeSearchText((s.pioneers ?? []).join(' '));
      let score = 0;
      if (titleNorm.includes(q)) score += 8;
      if (subtitleNorm.includes(q)) score += 4;
      if (rawPioneersNorm.includes(q)) score += 5;
      if (venueNorm.includes(q)) score += 2;
      if (score > 0) {
        hits.push({
          key: `style:${s.id}`,
          kind: 'style',
          title: s.title,
          subtitle: `${formatCompactYear(s, isEn)} · ${s.geo?.city ?? t('constellation.unknownCity')}`,
          accentColor: familyById.get(s.family)?.color ?? '#60A5FA',
          focus: { type: 'style', styleId: s.id },
          score,
        });
      }
    }

    // 3. Pioneers
    for (const p of data.pioneers ?? []) {
      const nameNorm = normalizeSearchText(p.name);
      const cnNorm = normalizeSearchText(p.cnName ?? '');
      const roleNorm = normalizeSearchText(p.role ?? '');
      const cityNorm = normalizeSearchText(p.city ?? '');
      let score = 0;
      if (nameNorm.includes(q) || cnNorm.includes(q)) score += 9;
      if (roleNorm.includes(q) || cityNorm.includes(q)) score += 2;
      if (score > 0) {
        hits.push({
          key: `pioneer:${p.id}`,
          kind: 'pioneer',
          title: p.cnName && !isEn ? `${p.name} (${p.cnName})` : p.name,
          subtitle: `${p.era} · ${p.city}`,
          accentColor: '#34D399',
          focus: { type: 'pioneer', pioneerId: p.id },
          score,
        });
      }
    }

    // 4. Music
    for (const m of data.music ?? []) {
      const titleLower = normalizeSearchText(m.title);
      const sigLower = normalizeSearchText(m.rhythmSignature ?? '');
      const descLower = normalizeSearchText(m.description ?? '');
      let score = 0;
      if (titleLower.includes(q)) score += 8;
      if (sigLower.includes(q)) score += 4;
      if (descLower.includes(q)) score += 1;
      if (score > 0) {
        hits.push({
          key: `music:${m.id}`,
          kind: 'music',
          title: m.title,
          subtitle: `${m.bpmRange[0]}–${m.bpmRange[1]} BPM · ${m.rhythmSignature}`,
          accentColor: m.color || '#F472B6',
          focus: { type: 'music', musicId: m.id },
          score,
        });
      }
    }

    // 5. Move DNA
    for (const mv of data.moves ?? []) {
      const titleLower = mv.title.toLowerCase();
      const enLower = (mv.enTitle ?? '').toLowerCase();
      const tagLower = (mv.tagline ?? '').toLowerCase();
      let score = 0;
      if (titleLower.includes(q) || enLower.includes(q)) score += 8;
      if (tagLower.includes(q)) score += 3;
      if (score > 0) {
        hits.push({
          key: `move:${mv.id}`,
          kind: 'move',
          title: mv.enTitle && mv.enTitle !== mv.title ? `${mv.title} · ${mv.enTitle}` : mv.title,
          subtitle: `${t('globe.stylesCount', { count: mv.styleIds.length })} · ${mv.tagline}`,
          accentColor: '#C084FC',
          focus: { type: 'move', moveId: mv.id },
          score,
        });
      }
    }

    return hits.sort((a, b) => b.score - a.score).slice(0, 12);
  }, [searchQuery, allCityCoordsById, stylesWithGeo, familyById, data.pioneers, data.music, data.moves, isEn, t]);

  // Mount Globe ONCE (no htmlElementsData!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const globe = new Globe(el, { animateIn: true });
    globeRef.current = globe;

    const width = Math.max(el.clientWidth, 320);
    const height = Math.max(el.clientHeight, 320);

    globe
      .width(width)
      .height(height)
      .backgroundColor('#060911')
      .atmosphereColor('#5C7CFA')
      .atmosphereAltitude(0.16)
      .globeMaterial(
        new THREE.MeshPhongMaterial({
          color: '#070C18',
          emissive: '#050812',
          shininess: 12,
          specular: new THREE.Color('#1a2540'),
        }),
      )
      .polygonsData(countryFeatures)
      .polygonCapColor(() => '#161F33')
      .polygonSideColor(() => 'rgba(13, 18, 32, 0.7)')
      .polygonStrokeColor(() => 'rgba(164, 190, 232, 0.24)')
      .polygonAltitude(0.005)
      .polygonsTransitionDuration(0)
      .pathsData(usStatePaths)
      .pathPoints('points')
      .pathPointLat('lat')
      .pathPointLng('lng')
      .pathPointAlt(0.009)
      .pathColor(() => 'rgba(232, 176, 75, 0.22)')
      .pathStroke(0.45)
      .pathTransitionDuration(0)
      .pointLat('lat')
      .pointLng('lng')
      .pointAltitude((d) => {
        const c = d as CityCluster;
        const boost = c.isHub ? 0.018 : c.isSelected ? 0.014 : 0;
        return Math.min(0.06, 0.016 + c.count * 0.004 + boost);
      })
      .pointRadius((d) => {
        const c = d as CityCluster;
        if (c.isHub) return 0.62;
        if (c.isSelected) return 0.56;
        if (c.isDimmed) return Math.min(0.32, 0.2 + c.count * 0.025);
        return Math.min(0.48, 0.28 + c.count * 0.042);
      })
      .pointColor((d) => {
        const c = d as CityCluster;
        if (c.isHub || c.isSelected) return '#E8B04B';
        if (c.isDimmed) return hexToRgba(c.color, 0.28);
        return c.color;
      })
      .pointLabel((d) => {
        const c = d as CityCluster;
        const countLabel = tRef.current('globe.stylesCount', { count: c.count });
        const hint = isEnRef.current ? 'Click to bloom city styles' : '点击展开同城星图';
        return `<div style="padding:6px 10px;border-radius:10px;background:rgba(10,14,24,0.92);border:1px solid rgba(255,255,255,0.16);color:#f4f1ea;font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,0.45);"><strong>${escapeHtml(c.city)}</strong> · ${escapeHtml(countLabel)}<div style="font-size:10.5px;color:#9aa0ae;margin-top:2px;">${escapeHtml(hint)}</div></div>`;
      })
      .onPointClick((d) => {
        const c = d as CityCluster;
        navigateFocusRef.current({ type: 'city', clusterId: c.clusterId });
      })
      .onGlobeClick(() => {
        if (detailSheetRef.current) {
          setDetailSheet(null);
        } else if (focusRef.current) {
          handleClearFocusRef.current();
        }
      })
      .ringLat('lat')
      .ringLng('lng')
      .ringColor((d: object) => {
        const c = d as CityCluster;
        const base = c.isSelected || c.isHub ? '#E8B04B' : c.color;
        return (t: number) => hexToRgba(base, Math.max(0, 1 - t));
      })
      .ringMaxRadius((d) => {
        const c = d as CityCluster;
        return c.isHub ? 4.8 : c.isSelected ? 4.2 : 3.0;
      })
      .ringPropagationSpeed((d) => {
        const c = d as CityCluster;
        return c.isHub || c.isSelected ? 1.85 : 1.3;
      })
      .ringRepeatPeriod((d) => {
        const c = d as CityCluster;
        return c.isHub || c.isSelected ? 920 : 1400;
      })
      .arcStartLat('startLat')
      .arcStartLng('startLng')
      .arcEndLat('endLat')
      .arcEndLng('endLng')
      .arcColor('color')
      .arcStroke(() => null)
      .arcAltitude((d) => {
        const a = d as GlobeArcDatum;
        const dLat = ((a.endLat - a.startLat) * Math.PI) / 180;
        const dLng = ((a.endLng - a.startLng) * Math.PI) / 180;
        const lat1 = (a.startLat * Math.PI) / 180;
        const lat2 = (a.endLat * Math.PI) / 180;
        const h =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
        const ang = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
        return Math.min(0.32, Math.max(0.055, ang * 0.24));
      })
      .arcDashLength((d) => {
        const a = d as GlobeArcDatum;
        if (!a.isActive) return 1;
        return isDirectionalEdge(a.edge) ? 0.86 : 0.32;
      })
      .arcDashGap((d) => {
        const a = d as GlobeArcDatum;
        if (!a.isActive) return 0;
        return isDirectionalEdge(a.edge) ? 0.14 : 0.16;
      })
      .arcDashInitialGap((d) => ((d as GlobeArcDatum).isActive ? 0.2 : 0))
      .arcDashAnimateTime((d) => {
        const a = d as GlobeArcDatum;
        return a.isActive && isDirectionalEdge(a.edge) ? 6800 : 0;
      })
      .arcLabel((d) => {
        const a = d as GlobeArcDatum;
        return `<div style="padding:5px 9px;border-radius:8px;background:rgba(10,14,24,0.92);border:1px solid rgba(255,255,255,0.14);color:#f4f1ea;font-size:11px;">${escapeHtml(a.label)}</div>`;
      })
      .onArcClick((d) => {
        const a = d as GlobeArcDatum;
        navigateFocusRef.current({ type: 'style', styleId: a.edge.target });
      })
      .onZoom(() => {
        scheduleSyncRef.current();
      });

    const controls = globe.controls();
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = false;
    controls.minDistance = 140;
    controls.maxDistance = 480;

    const handleControlChange = () => {
      scheduleSyncRef.current();
    };
    controls.addEventListener('change', handleControlChange);

    const initialStyle = selectedStyleId ? styleByIdRef.current.get(selectedStyleId) : undefined;
    if (initialStyle?.geo) {
      const targetPov = {
        lat: initialStyle.geo.lat,
        lng: initialStyle.geo.lng,
        altitude: initialStyle.geo.clusterId.startsWith('nyc-') ? 0.56 : 0.92,
      };
      globe.pointOfView(targetPov, 0);
    } else {
      globe.pointOfView(INITIAL_POV, 0);
    }
    setViewportSize({ w: width, h: height });

    const handleWindowResize = () => {
      scheduleSyncRef.current();
    };
    window.addEventListener('resize', handleWindowResize);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 100);
        const h = Math.max(Math.floor(entry.contentRect.height), 100);
        globe.width(w).height(h);
        setViewportSize({ w, h });
        scheduleSyncRef.current();
      }
    });
    resizeObserver.observe(el);

    // Initial projection after canvas settles
    const initRaf = window.requestAnimationFrame(() => {
      syncOverlayRef.current();
    });

    return () => {
      window.cancelAnimationFrame(initRaf);
      controls.removeEventListener('change', handleControlChange);
      window.removeEventListener('resize', handleWindowResize);
      resizeObserver.disconnect();
      if (syncRafRef.current !== null) {
        window.cancelAnimationFrame(syncRafRef.current);
        syncRafRef.current = null;
      }
      if (flyAnimRafRef.current !== null) {
        window.cancelAnimationFrame(flyAnimRafRef.current);
        flyAnimRafRef.current = null;
      }
      globeRef.current = null;
      globe._destructor();
    };
    // Mount once; dynamic layers update in separate effects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reactive updates: points, rings, arcs, and screen-space label layout
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.pointsData(clusters);
    scheduleSyncRef.current();
  }, [clusters]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.ringsData(rings);
  }, [rings]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.arcsData(arcs);
  }, [arcs]);

  // Measure actual top HUD height so constellation satellites & labels never invade HUD controls
  useEffect(() => {
    const measureHud = () => {
      const desktopEl = desktopHudRef.current;
      const mobileEl = mobileHudRef.current;
      const activeEl =
        desktopEl && desktopEl.offsetHeight > 0
          ? desktopEl
          : mobileEl && mobileEl.offsetHeight > 0
            ? mobileEl
            : null;
      if (!activeEl) return;
      const nextBottom = Math.ceil(activeEl.offsetTop + activeEl.offsetHeight + 10);
      setTopHudBottom((prev) => (Math.abs(prev - nextBottom) >= 2 ? nextBottom : prev));
    };

    measureHud();
    const ro = new ResizeObserver(measureHud);
    if (desktopHudRef.current) ro.observe(desktopHudRef.current);
    if (mobileHudRef.current) ro.observe(mobileHudRef.current);
    return () => ro.disconnect();
  }, [viewportSize, isEn, focus, focusHistory.length]);

  useEffect(() => {
    scheduleSyncRef.current();
  }, [focus, viewportSize, topHudBottom, hubClusterId, isEn]);

  // Auto-play timeline once on initial page load (earliest -> latest)
  useEffect(() => {
    if (!shouldRunIntro) return;
    hasAutoPlayedIntro = true;
    const startTimer = window.setTimeout(() => {
      if (isIntroPlaybackRef.current && !focusRef.current) {
        setIsIntroPlaying(true);
        setIsPlayingTime(true);
      }
    }, 650);
    return () => window.clearTimeout(startTimer);
  }, [shouldRunIntro]);

  // Time-lapse playback timer
  useEffect(() => {
    if (!isPlayingTime) return;
    const stepMs = isIntroPlaybackRef.current ? 95 : 160;
    const timer = window.setInterval(() => {
      setActiveYear((prev) => {
        const current = prev ?? MIN_YEAR;
        if (current >= maxYear) {
          const wasIntro = isIntroPlaybackRef.current;
          isIntroPlaybackRef.current = false;
          setIsIntroPlaying(false);
          setIsPlayingTime(false);
          if (wasIntro) {
            setTimeMode('all');
            if (!focusRef.current) {
              setShowEntryHooks(true);
            }
            return null;
          }
          return maxYear;
        }
        return current + 1;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [isPlayingTime, maxYear]);

  const handleSkipIntro = () => {
    isIntroPlaybackRef.current = false;
    setIsIntroPlaying(false);
    setIsPlayingTime(false);
    setTimeMode('all');
    setActiveYear(null);
    if (!focusRef.current) {
      setShowEntryHooks(true);
    }
  };

  const handleSelectEntryHook = (hook: EntryHookId | 'free') => {
    isIntroPlaybackRef.current = false;
    setIsIntroPlaying(false);
    setIsPlayingTime(false);
    setShowEntryHooks(false);
    setTimeMode('all');
    setActiveYear(null);
    if (hook === 'free') {
      setActiveHookId(null);
      return;
    }
    setFocus(null);
    setDetailSheet(null);
    setActiveHookId(hook);
    flyToPov(ENTRY_HOOK_CONFIG[hook].pov, 950);
  };

  const handleRegionJump = (preset: (typeof REGION_PRESETS)[number]) => {
    setActiveRegionId(preset.id);
    flyToPov(preset.pov, 950);
  };

  const handleResetView = () => {
    setActiveRegionId('global');
    flyToPov(INITIAL_POV, 950);
  };

  const handleTogglePlayTime = () => {
    isIntroPlaybackRef.current = false;
    setIsIntroPlaying(false);
    if (isPlayingTime) {
      setIsPlayingTime(false);
      return;
    }
    setShowEntryHooks(false);
    if (timeMode === 'all' || activeYear === null || activeYear >= maxYear) {
      setTimeMode('cumulative');
      setActiveYear(MIN_YEAR);
    }
    setIsPlayingTime(true);
  };

  const handleSliderChange = (nextYear: number) => {
    isIntroPlaybackRef.current = false;
    setIsIntroPlaying(false);
    setIsPlayingTime(false);
    setShowEntryHooks(false);
    setActiveYear(nextYear);
    if (timeMode === 'all') setTimeMode('cumulative');
  };

  const handleEraBookmark = (year: number | null, mode: TimeMode) => {
    isIntroPlaybackRef.current = false;
    setIsIntroPlaying(false);
    setIsPlayingTime(false);
    setShowEntryHooks(false);
    setTimeMode(mode);
    setActiveYear(year);
  };

  const toggleEdgeKind = (kind: EdgeKind) => {
    setEnabledEdgeKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  // Breadcrumb label helper
  const getFocusChipLabel = useCallback(
    (item: GlobeFocus): { prefix: string; text: string; color: string } => {
      if (item.type === 'city') {
        const c = clusterById.get(item.clusterId) ?? allCityCoordsById.get(item.clusterId);
        return {
          prefix: '',
          text: c ? parseCityLabel(c.city, isEn).primary : item.clusterId,
          color: '#E8B04B',
        };
      }
      if (item.type === 'style') {
        const st = styleById.get(item.styleId);
        return {
          prefix: '',
          text: st?.title ?? item.styleId,
          color: st ? (familyById.get(st.family)?.color ?? '#60A5FA') : '#60A5FA',
        };
      }
      if (item.type === 'music') {
        const m = musicById.get(item.musicId);
        return {
          prefix: t('globe.breadcrumbMusicPrefix'),
          text: m?.title ?? item.musicId,
          color: m?.color ?? '#F472B6',
        };
      }
      if (item.type === 'pioneer') {
        const p = pioneerById.get(item.pioneerId);
        return {
          prefix: t('globe.breadcrumbPioneerPrefix'),
          text: p ? (p.cnName && !isEn ? `${p.name} (${p.cnName})` : p.name) : item.pioneerId,
          color: '#34D399',
        };
      }
      const mv = moveById.get(item.moveId);
      return {
        prefix: t('globe.breadcrumbMovePrefix'),
        text: mv?.title ?? item.moveId,
        color: '#C084FC',
      };
    },
    [allCityCoordsById, clusterById, familyById, isEn, moveById, musicById, pioneerById, styleById, t],
  );

  const breadcrumbs = useMemo(() => {
    if (!focus) return [] as GlobeFocus[];
    return [...focusHistory, focus];
  }, [focusHistory, focus]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#060911] select-none">
      {/* Globe WebGL Canvas Container */}
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle radial vignette for depth */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(3,5,10,0.58)_100%)]" />

      {/* Zero-Overlap Screen-Space SVG Leader Ticks Layer */}
      <svg
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        aria-hidden="true"
      >
        {placedLabels.map((p) => {
          if (!p.displaced) return null;
          const c = clusterById.get(p.id);
          if (!c || c.clusterId === hubClusterId) return null;
          const isActive = c.isSelected || c.isHighlighted;
          const stroke = isActive ? '#E8B04B' : c.color;
          const opacity = c.isDimmed && hoveredCityId !== c.clusterId ? 0.24 : 0.72;
          return (
            <g key={p.id} opacity={opacity}>
              <line
                x1={p.anchorX}
                y1={p.anchorY}
                x2={p.x}
                y2={p.y}
                stroke={stroke}
                strokeWidth="1"
                strokeLinecap="round"
              />
              <circle cx={p.anchorX} cy={p.anchorY} r="2.5" fill={stroke} />
            </g>
          );
        })}
      </svg>

      {/* Zero-Overlap Screen-Space Bilingual City Pills Layer */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {placedLabels.map((p) => {
          const c = clusterById.get(p.id);
          if (!c) return null;
          // Hide duplicate label when this exact city is the active hub rendered by GlobeRadialConstellation
          if (c.clusterId === hubClusterId) return null;

          const cachedLabel = cityLabelCache.get(c.clusterId);
          const primary = cachedLabel?.primary ?? c.city;
          const secondary = cachedLabel?.secondary ?? '';
          const isHovered = hoveredCityId === c.clusterId;
          const isHighlighted = c.isSelected || c.isHighlighted;
          const opacity = c.isDimmed && !isHovered ? 0.32 : 1;

          return (
            <button
              key={c.clusterId}
              type="button"
              title={
                c.count > 1
                  ? t('globe.cityPillTooltipMulti', { city: c.city, count: c.count })
                  : t('globe.cityPillTooltipSingle', { city: c.city, title: c.leadStyle.title })
              }
              onClick={(ev) => {
                ev.stopPropagation();
                navigateFocus({ type: 'city', clusterId: c.clusterId });
              }}
              onMouseEnter={() => setHoveredCityId(c.clusterId)}
              onMouseLeave={() =>
                setHoveredCityId((prev) => (prev === c.clusterId ? null : prev))
              }
              className="pointer-events-auto absolute inline-flex items-center gap-1.5 rounded-[10px] text-left whitespace-nowrap backdrop-blur-md transition-[opacity,border-color,box-shadow,background-color] duration-150 cursor-pointer"
              style={{
                left: `${p.x}px`,
                top: `${p.y}px`,
                transform: `translate(-50%, -50%) scale(${isHovered ? 1.07 : 1})`,
                padding: isHighlighted ? '4px 8px' : '3px 7px',
                background: isHighlighted
                  ? 'rgba(18, 24, 39, 0.95)'
                  : 'rgba(9, 13, 24, 0.82)',
                border: isHighlighted
                  ? '1px solid rgba(232, 176, 75, 0.88)'
                  : `1px solid ${hexToRgba(c.color, isHovered ? 0.88 : 0.44)}`,
                boxShadow: isHighlighted
                  ? '0 0 18px rgba(232, 176, 75, 0.4), 0 6px 16px rgba(0, 0, 0, 0.5)'
                  : '0 4px 12px rgba(0, 0, 0, 0.42)',
                opacity,
                zIndex: isHovered ? 24 : isHighlighted ? 14 : 2,
              }}
            >
              <span
                className="shrink-0 rounded-full"
                style={{
                  width: isHighlighted ? '6.5px' : '5.5px',
                  height: isHighlighted ? '6.5px' : '5.5px',
                  background: isHighlighted ? '#E8B04B' : c.color,
                  boxShadow: isHighlighted ? '0 0 8px rgba(232, 176, 75, 0.8)' : 'none',
                }}
              />
              <span className="flex flex-col items-start justify-center leading-none gap-[1.5px]">
                <span
                  className="text-[10px] font-semibold leading-[1.15]"
                  style={{ color: isHighlighted ? '#FBF5E6' : '#F4F1EA' }}
                >
                  {primary}
                </span>
                {secondary && (
                  <span
                    className="text-[8px] font-medium leading-[1.1] tracking-[0.015em]"
                    style={{ color: isHighlighted ? '#E8D7B0' : '#94A3B8' }}
                  >
                    {secondary}
                  </span>
                )}
              </span>
              {c.count > 1 && (
                <span
                  className="ml-0.5 inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full px-1 text-[8.5px] font-bold leading-none tabular-nums"
                  style={{
                    background: isHighlighted ? '#E8B04B' : hexToRgba(c.color, 0.25),
                    color: isHighlighted ? '#0B0F1A' : '#F4F1EA',
                    border: isHighlighted
                      ? '1px solid #FDE68A'
                      : `1px solid ${hexToRgba(c.color, 0.55)}`,
                  }}
                >
                  {c.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== MOBILE TOP HUD (< 768px) ==================== */}
      <div
        ref={mobileHudRef}
        className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-20 flex flex-col gap-1.5 md:hidden"
      >
        {/* Compact single top row: Search + Filter toggle */}
        <div className="pointer-events-auto relative flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-museum-muted" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setIsSearchFocused(false), 160)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActiveSearchIdx(0);
              }}
              onKeyDown={(e) => {
                if (!isSearchFocused || searchResults.length === 0) return;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveSearchIdx((idx) => (idx + 1) % searchResults.length);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveSearchIdx((idx) => (idx <= 0 ? searchResults.length - 1 : idx - 1));
                } else if (e.key === 'Enter') {
                  const chosen = searchResults[activeSearchIdx >= 0 ? activeSearchIdx : 0];
                  if (chosen) {
                    e.preventDefault();
                    navigateFocus(chosen.focus);
                    setSearchQuery('');
                    setActiveSearchIdx(-1);
                    setIsSearchFocused(false);
                  }
                }
              }}
              placeholder={t('globe.searchPlaceholder')}
              className="h-9 w-full rounded-xl border border-white/12 bg-[#0b101d]/84 pl-8 pr-7 text-xs text-museum-ink placeholder:text-museum-muted/75 backdrop-blur-xl focus:border-amber-300/50 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-museum-muted hover:text-museum-ink cursor-pointer"
                aria-label={t('globe.clearSearch')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Mobile Multi-Entity Search Dropdown */}
            {isSearchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-72 overflow-y-auto rounded-xl border border-white/14 bg-[#0b101d]/96 p-1.5 shadow-2xl backdrop-blur-xl">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-museum-muted">{t('globe.noResults')}</p>
                ) : (
                  searchResults.map((item, idx) => {
                    const meta = SEARCH_KIND_META[item.kind];
                    const isActiveItem = idx === activeSearchIdx;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActiveSearchIdx(idx)}
                        onClick={() => {
                          navigateFocus(item.focus);
                          setSearchQuery('');
                          setActiveSearchIdx(-1);
                          setIsSearchFocused(false);
                        }}
                        className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isActiveItem ? 'bg-white/[0.12]' : 'hover:bg-white/[0.08]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: item.accentColor }}
                            />
                            <span className="truncate text-xs font-medium text-museum-ink">
                              {item.title}
                            </span>
                            <span
                              className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium leading-none"
                              style={{
                                backgroundColor: meta.bg,
                                borderColor: meta.border,
                                color: meta.color,
                              }}
                            >
                              {t(meta.labelKey)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[10.5px] text-museum-muted">
                            {item.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsMobileFilterOpen((prev) => !prev)}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium backdrop-blur-xl transition-colors cursor-pointer ${
              isMobileFilterOpen || focus?.type === 'music'
                ? 'border-amber-300/60 bg-amber-500/20 text-amber-100'
                : 'border-white/12 bg-[#0b101d]/84 text-museum-ink'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
            <span>{t('globe.filterToggle')}</span>
          </button>

          {/* Reset view button */}
          <button
            type="button"
            onClick={handleResetView}
            title={t('region.resetView')}
            aria-label={t('region.resetView')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#0b101d]/84 text-museum-muted backdrop-blur-xl cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          {/* Sleek Frosted Filter Drawer (Edge Kinds + Music Ribbon) */}
          {isMobileFilterOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-white/14 bg-[#0b101d]/96 p-3 shadow-2xl backdrop-blur-xl space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {EDGE_FILTER_ITEMS.map(({ kind, labelKey }) => {
                  const enabled = enabledEdgeKinds.has(kind);
                  const color = EDGE_COLOR_MAP[kind];
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => toggleEdgeKind(kind)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] transition-all cursor-pointer ${
                        enabled
                          ? 'bg-white/[0.09] text-museum-ink'
                          : 'border-white/8 bg-transparent text-museum-muted/60'
                      }`}
                      style={enabled ? { borderColor: hexToRgba(color, 0.55) } : undefined}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: enabled ? color : 'rgba(148,163,184,0.35)' }}
                      />
                      <span>{t(labelKey)}</span>
                    </button>
                  );
                })}
              </div>

              {flagshipMusic.length > 0 && (
                <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                  <div className="flex items-center gap-1 text-[10.5px] font-medium text-pink-200/85">
                    <Music className="h-3 w-3 text-pink-300" />
                    <span>{t('globe.musicRibbonLabel')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {flagshipMusic.map(({ id, label, music }) => {
                      const active = focus?.type === 'music' && focus.musicId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            if (active) handleClearFocus();
                            else navigateFocus({ type: 'music', musicId: id });
                            setIsMobileFilterOpen(false);
                          }}
                          className="inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] transition-all cursor-pointer"
                          style={
                            active
                              ? {
                                  backgroundColor: hexToRgba(music.color, 0.24),
                                  borderColor: hexToRgba(music.color, 0.85),
                                  color: '#FBF5E6',
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.03)',
                                  borderColor: 'rgba(255,255,255,0.12)',
                                  color: '#C5CDDC',
                                }
                          }
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: music.color }}
                          />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Ultra-sleek horizontal scrollable Region pill strip */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {REGION_PRESETS.map((preset) => {
            const active = activeRegionId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleRegionJump(preset)}
                className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] backdrop-blur-xl transition-all cursor-pointer ${
                  active
                    ? 'border-amber-300/65 bg-amber-500/22 text-amber-100 shadow-sm'
                    : 'border-white/10 bg-[#0b101d]/74 text-museum-muted'
                }`}
              >
                {t(preset.labelKey)}
              </button>
            );
          })}
        </div>

        {/* Super compact 1-row Breadcrumb pill when focused */}
        {focus && (
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-amber-300/30 bg-[#0b101d]/86 px-2 py-1 backdrop-blur-xl w-fit max-w-full shadow-lg">
            {focusHistory.length > 0 && (
              <button
                type="button"
                onClick={handleGoBackFocus}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10.5px] text-museum-ink cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>{t('globe.back')}</span>
              </button>
            )}
            {(() => {
              const chip = getFocusChipLabel(focus);
              return (
                <span className="inline-flex min-w-0 items-center gap-1 px-1 text-[10.5px] font-medium text-amber-100">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: chip.color }}
                  />
                  <span className="truncate max-w-[160px]">
                    {chip.prefix}
                    {chip.text}
                  </span>
                </span>
              );
            })()}
            <button
              type="button"
              onClick={handleClearFocus}
              className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-museum-muted cursor-pointer"
              aria-label={t('globe.clearFocus')}
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </div>
        )}
      </div>

      {/* ==================== DESKTOP TOP HUD (>= 768px) ==================== */}
      <div
        ref={desktopHudRef}
        className="pointer-events-none hidden md:flex md:flex-col md:gap-1.5 absolute top-4 left-4 z-20 max-w-[700px]"
      >
        {/* Region Focus Pills + Reset */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-[#0b101d]/75 p-1.5 backdrop-blur-xl shadow-lg w-fit max-w-full">
          <span className="inline-flex items-center gap-1 px-2 text-[10.5px] font-medium text-amber-200/85">
            <GlobeIcon className="h-3.5 w-3.5 text-amber-300" />
            <span>{t('region.viewLabel')}</span>
          </span>
          {REGION_PRESETS.map((preset) => {
            const active = activeRegionId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleRegionJump(preset)}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-all cursor-pointer ${
                  active
                    ? 'border-amber-300/60 bg-amber-500/18 text-amber-100 shadow-sm'
                    : 'border-white/8 bg-white/[0.03] text-museum-muted hover:text-museum-ink hover:bg-white/[0.08]'
                }`}
              >
                {t(preset.labelKey)}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleResetView}
            title={t('region.resetView')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-museum-muted hover:text-museum-ink hover:border-white/25 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Search Input + Edge Kind Filters */}
        <div className="pointer-events-auto flex flex-row flex-nowrap items-center gap-1.5">
          <div className="relative w-[292px] shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-museum-muted" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setIsSearchFocused(false), 160)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActiveSearchIdx(0);
              }}
              onKeyDown={(e) => {
                if (!isSearchFocused || searchResults.length === 0) return;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveSearchIdx((idx) => (idx + 1) % searchResults.length);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveSearchIdx((idx) => (idx <= 0 ? searchResults.length - 1 : idx - 1));
                } else if (e.key === 'Enter') {
                  const chosen = searchResults[activeSearchIdx >= 0 ? activeSearchIdx : 0];
                  if (chosen) {
                    e.preventDefault();
                    navigateFocus(chosen.focus);
                    setSearchQuery('');
                    setActiveSearchIdx(-1);
                    setIsSearchFocused(false);
                  }
                }
              }}
              placeholder={t('globe.searchPlaceholder')}
              className="w-full rounded-xl border border-white/12 bg-[#0b101d]/82 py-1.5 pl-8 pr-7 text-xs text-museum-ink placeholder:text-museum-muted/75 backdrop-blur-xl focus:border-amber-300/50 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-museum-muted hover:text-museum-ink cursor-pointer"
                aria-label={t('globe.clearSearch')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Multi-Entity Search Dropdown */}
            {isSearchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-80 w-[330px] max-w-[92vw] overflow-y-auto rounded-xl border border-white/14 bg-[#0b101d]/96 p-1.5 shadow-2xl backdrop-blur-xl">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-museum-muted">
                    {t('globe.noResults')}
                  </p>
                ) : (
                  searchResults.map((item, idx) => {
                    const meta = SEARCH_KIND_META[item.kind];
                    const isActiveItem = idx === activeSearchIdx;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActiveSearchIdx(idx)}
                        onClick={() => {
                          navigateFocus(item.focus);
                          setSearchQuery('');
                          setActiveSearchIdx(-1);
                          setIsSearchFocused(false);
                        }}
                        className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isActiveItem ? 'bg-white/[0.12]' : 'hover:bg-white/[0.08]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: item.accentColor }}
                            />
                            <span className="truncate text-xs font-medium text-museum-ink">
                              {item.title}
                            </span>
                            <span
                              className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium leading-none"
                              style={{
                                backgroundColor: meta.bg,
                                borderColor: meta.border,
                                color: meta.color,
                              }}
                            >
                              {t(meta.labelKey)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[10.5px] text-museum-muted">
                            {item.subtitle}
                          </p>
                        </div>
                        <span className="mt-0.5 shrink-0 text-amber-300/70">
                          {item.kind === 'city' && <MapPin className="h-3.5 w-3.5" />}
                          {item.kind === 'style' && <Compass className="h-3.5 w-3.5" />}
                          {item.kind === 'pioneer' && <User className="h-3.5 w-3.5" />}
                          {item.kind === 'music' && <Music className="h-3.5 w-3.5" />}
                          {item.kind === 'move' && <Layers className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Edge Kind Filter Pills */}
          <div className="flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-[#0b101d]/72 px-1.5 py-1 backdrop-blur-xl">
            {EDGE_FILTER_ITEMS.map(({ kind, labelKey }) => {
              const enabled = enabledEdgeKinds.has(kind);
              const color = EDGE_COLOR_MAP[kind];
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => toggleEdgeKind(kind)}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] transition-all cursor-pointer ${
                    enabled
                      ? 'bg-white/[0.08] text-museum-ink'
                      : 'border-transparent bg-transparent text-museum-muted/55 hover:text-museum-muted'
                  }`}
                  style={enabled ? { borderColor: hexToRgba(color, 0.55) } : undefined}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: enabled ? color : 'rgba(148,163,184,0.35)' }}
                  />
                  <span>{t(labelKey)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Music Dimension Ribbon */}
        {flagshipMusic.length > 0 && (
          <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-[#0b101d]/72 px-2 py-1 backdrop-blur-xl w-fit max-w-full">
            <span className="inline-flex shrink-0 items-center gap-1 pr-1 text-[10px] font-medium text-pink-200/85">
              <Music className="h-3 w-3 text-pink-300" />
              <span>{t('globe.musicRibbonLabel')}</span>
            </span>
            {flagshipMusic.map(({ id, label, music }) => {
              const active = focus?.type === 'music' && focus.musicId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (active) handleClearFocus();
                    else navigateFocus({ type: 'music', musicId: id });
                  }}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] transition-all cursor-pointer"
                  style={
                    active
                      ? {
                          backgroundColor: hexToRgba(music.color, 0.24),
                          borderColor: hexToRgba(music.color, 0.85),
                          color: '#FBF5E6',
                          boxShadow: `0 0 12px ${hexToRgba(music.color, 0.35)}`,
                        }
                      : {
                          backgroundColor: 'rgba(255,255,255,0.03)',
                          borderColor: 'rgba(255,255,255,0.09)',
                          color: '#B8C0D0',
                        }
                  }
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: music.color }}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Focus History Breadcrumb Bar */}
        {focus && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-amber-300/28 bg-[#0b101d]/84 px-2 py-1 backdrop-blur-xl w-fit max-w-full shadow-lg">
            {focusHistory.length > 0 && (
              <button
                type="button"
                onClick={handleGoBackFocus}
                className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-museum-ink hover:bg-white/[0.12] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>{t('globe.back')}</span>
              </button>
            )}
            <div className="flex flex-wrap items-center gap-0.5">
              {breadcrumbs.map((item, idx) => {
                const chip = getFocusChipLabel(item);
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${item.type}-${idx}`}>
                    {idx > 0 && (
                      <ChevronRight className="h-3 w-3 shrink-0 text-museum-muted/60" />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (isLast) return;
                        setFocusHistory((hist) => hist.slice(0, idx));
                        navigateFocus(item, false);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] transition-colors ${
                        isLast
                          ? 'bg-amber-400/18 text-amber-100 font-medium border border-amber-300/40'
                          : 'text-museum-muted hover:text-museum-ink hover:bg-white/[0.06] cursor-pointer'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: chip.color }}
                      />
                      <span className="truncate max-w-[140px]">
                        {chip.prefix}
                        {chip.text}
                      </span>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleClearFocus}
              className="ml-1 inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-museum-muted hover:text-museum-ink hover:border-white/25 transition-colors cursor-pointer"
            >
              <X className="h-2.5 w-2.5" />
              <span>{t('globe.clearFocus')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Subtle empty-geo guard if data isn't ready yet */}
      {stylesWithGeo.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="rounded-2xl border border-white/12 bg-[#0b101d]/85 px-5 py-3 text-xs text-museum-muted backdrop-blur-xl">
            {t('globe.waitingGeo')}
          </div>
        </div>
      )}

      {/* Radial Bloom Constellation Overlay */}
      <GlobeRadialConstellation
        data={data}
        focus={focus}
        anchor={focusAnchor}
        bounds={bounds}
        visibleStyleIds={visibleStyleIdSet}
        onNavigateFocus={(next) => navigateFocus(next)}
        onOpenDetailSheet={(mode, styleId) => setDetailSheet({ mode, styleId })}
        onOpenMoveLab={onOpenMove}
        onCloseFocus={handleClearFocus}
        groovePlayer={groovePlayer}
      />

      {/* Empty Timeline Slice Notice */}
      {stylesWithGeo.length > 0 && visibleStyles.length === 0 && (
        <div className="pointer-events-auto absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-amber-300/35 bg-[#0b101d]/92 px-5 py-3.5 text-center shadow-2xl backdrop-blur-xl">
          <p className="text-xs font-medium text-museum-ink">{t('globe.emptySliceTitle')}</p>
          <p className="mt-1 text-[11px] text-museum-muted">{t('globe.emptySliceSub')}</p>
          <button
            type="button"
            onClick={() => {
              setTimeMode('all');
              setActiveYear(null);
            }}
            className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-500/20 px-3 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30 cursor-pointer"
          >
            {t('globe.timeAll')}
          </button>
        </div>
      )}

      {/* On-Demand Detail Sheet (Video Theater / Encyclopedia) */}
      {detailSheet !== null && (
        <GlobeSpotlightPanel
          data={data}
          styleId={detailSheet.styleId}
          mode={detailSheet.mode}
          onSwitchMode={(nextMode) =>
            setDetailSheet((prev) => (prev ? { ...prev, mode: nextMode } : null))
          }
          onClose={() => setDetailSheet(null)}
          onFocusCity={(clusterId) => {
            setDetailSheet(null);
            navigateFocus({ type: 'city', clusterId });
          }}
          onFocusStyle={(styleId) => {
            setDetailSheet((prev) => (prev ? { ...prev, styleId } : null));
            navigateFocus({ type: 'style', styleId });
          }}
          onFocusMusic={(musicId) => {
            setDetailSheet(null);
            navigateFocus({ type: 'music', musicId });
          }}
          onFocusPioneer={(pioneerId) => {
            setDetailSheet(null);
            navigateFocus({ type: 'pioneer', pioneerId });
          }}
          onFocusMove={(moveId) => {
            setDetailSheet(null);
            navigateFocus({ type: 'move', moveId });
          }}
          onOpenMoveLab={onOpenMove}
          groovePlayer={groovePlayer}
        />
      )}

      {/* Synchronized Intro Era Caption Pill (only while initial auto-play is running) */}
      {isIntroPlaying && activeYear !== null && !focus && (
        <div className="pointer-events-auto absolute bottom-[68px] left-1/2 z-30 flex w-[calc(100%-24px)] max-w-xl -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-amber-300/35 bg-[#0a0f1c]/90 px-3.5 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl md:bottom-[142px]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="shrink-0 rounded-lg border border-amber-300/40 bg-amber-400/18 px-2 py-0.5 font-editorial text-sm font-semibold tabular-nums text-amber-100">
              {activeYear}
            </span>
            <p className="truncate text-xs font-medium text-[#F4F1EA] sm:text-[13px]">
              {getIntroStoryCaption(activeYear, isEn)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSkipIntro}
            className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#C8D0E0] transition hover:border-amber-300/40 hover:text-white cursor-pointer"
          >
            {t('globe.introSkip')}
          </button>
        </div>
      )}

      {/* 3 Human-Language Entry Hooks (shown once intro finishes or when reopened) */}
      {showEntryHooks && !focus && !isIntroPlaying && detailSheet === null && (
        <div className="pointer-events-auto absolute bottom-[68px] left-1/2 z-30 w-[calc(100%-20px)] max-w-2xl -translate-x-1/2 rounded-2xl border border-amber-300/30 bg-[#0a0f1c]/94 p-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.72)] backdrop-blur-xl md:bottom-[142px] md:p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{t('globe.hookHeading')}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowEntryHooks(false)}
              className="flex h-6 w-6 items-center justify-center rounded-full text-museum-muted hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={t('constellation.closeFocus')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => handleSelectEntryHook('latin')}
              className="group flex flex-col items-start gap-1 rounded-xl border border-amber-300/25 bg-amber-400/[0.08] p-2.5 text-left transition hover:border-amber-300/55 hover:bg-amber-400/[0.15] cursor-pointer"
            >
              <span className="text-xs font-semibold leading-snug text-[#FBF5E6] group-hover:text-amber-100">
                {t('globe.hookLatinTitle')}
              </span>
              <span className="text-[10.5px] leading-relaxed text-[#B8C0D0]">
                {t('globe.hookLatinSub')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectEntryHook('urban')}
              className="group flex flex-col items-start gap-1 rounded-xl border border-sky-300/25 bg-sky-400/[0.08] p-2.5 text-left transition hover:border-sky-300/55 hover:bg-sky-400/[0.15] cursor-pointer"
            >
              <span className="text-xs font-semibold leading-snug text-[#F4F8FF] group-hover:text-sky-100">
                {t('globe.hookUrbanTitle')}
              </span>
              <span className="text-[10.5px] leading-relaxed text-[#B8C0D0]">
                {t('globe.hookUrbanSub')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectEntryHook('free')}
              className="group flex flex-col items-start gap-1 rounded-xl border border-white/12 bg-white/[0.04] p-2.5 text-left transition hover:border-white/30 hover:bg-white/[0.09] cursor-pointer"
            >
              <span className="text-xs font-semibold leading-snug text-[#F4F1EA]">
                {t('globe.hookFreeTitle')}
              </span>
              <span className="text-[10.5px] leading-relaxed text-[#9CA6BC]">
                {t('globe.hookFreeSub')}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Active Entry Hook Insight Banner */}
      {activeHookId && !focus && detailSheet === null && (
        <div className="pointer-events-auto absolute bottom-[68px] left-1/2 z-30 flex w-[calc(100%-24px)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/35 bg-[#0b101d]/94 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl md:bottom-[142px]">
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-[#F4F1EA]">
            {t(ENTRY_HOOK_CONFIG[activeHookId].bannerKey)}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (activeHookId === 'latin') {
                  onOpenMove('cross-step-footwork');
                } else {
                  setActiveHookId(null);
                  navigateFocus({ type: 'style', styleId: 'term' });
                  setDetailSheet({ mode: 'encyclopedia', styleId: 'term' });
                }
              }}
              className="rounded-full border border-amber-300/45 bg-amber-400/18 px-3 py-1 text-[11px] font-medium text-amber-100 transition hover:bg-amber-400/30 cursor-pointer"
            >
              {t(ENTRY_HOOK_CONFIG[activeHookId].ctaKey)}
            </button>
            <button
              type="button"
              onClick={() => setActiveHookId(null)}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-museum-muted hover:text-white cursor-pointer"
              aria-label={t('globe.clearFocus')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle Re-open Entry Hooks Pill when idle */}
      {!showEntryHooks && !isIntroPlaying && !focus && !activeHookId && detailSheet === null && (
        <button
          type="button"
          onClick={() => setShowEntryHooks(true)}
          className="pointer-events-auto absolute right-3 bottom-[68px] z-20 inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-[#0b101d]/86 px-3 py-1.5 text-[11px] font-medium text-amber-200/95 shadow-lg backdrop-blur-xl transition hover:border-amber-300/60 hover:bg-[#131a2c] md:bottom-[140px] cursor-pointer"
        >
          <Sparkles className="h-3 w-3" />
          <span>{t('globe.introStartHere')}</span>
        </button>
      )}

      {/* ==================== MOBILE BOTTOM TIME SCRUBBER (< 768px, ~48px tall) ==================== */}
      <div className="pointer-events-auto absolute bottom-2.5 left-2.5 right-2.5 z-20 flex h-12 items-center gap-2 rounded-2xl border border-white/12 bg-[#0a0f1c]/86 px-2.5 backdrop-blur-xl shadow-[0_10px_28px_rgba(0,0,0,0.55)] md:hidden">
        <button
          type="button"
          onClick={handleTogglePlayTime}
          aria-label={isPlayingTime ? t('globe.pauseTimeline') : t('globe.playTimeline')}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-300/45 bg-amber-500/18 text-amber-200 cursor-pointer"
        >
          {isPlayingTime ? (
            <Pause className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
          )}
        </button>

        <span className="shrink-0 font-editorial text-sm font-semibold tabular-nums text-museum-ink min-w-[44px] text-center">
          {timeMode === 'all' || activeYear === null ? t('globe.timeAll') : activeYear}
        </span>

        <input
          type="range"
          min={MIN_YEAR}
          max={maxYear}
          value={activeYear ?? maxYear}
          aria-label={isEn ? 'Timeline year' : '时间轴年份'}
          onChange={(e) => handleSliderChange(Number(e.target.value))}
          className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-white/18 accent-amber-400"
        />

        <button
          type="button"
          onClick={() => handleEraBookmark(null, 'all')}
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer ${
            timeMode === 'all'
              ? 'border-amber-300/50 bg-amber-400/22 text-amber-100'
              : 'border-white/12 bg-white/[0.04] text-museum-muted'
          }`}
        >
          {t('globe.timeAll')}
        </button>
      </div>

      {/* ==================== DESKTOP BOTTOM TIME SCRUBBER (>= 768px) ==================== */}
      <div className="pointer-events-auto hidden md:block absolute bottom-4 left-3 right-3 z-20 mx-auto max-w-4xl rounded-2xl border border-white/12 bg-[#0a0f1c]/82 px-3.5 py-2.5 backdrop-blur-xl shadow-[0_14px_40px_rgba(0,0,0,0.55)]">
        <div className="flex flex-row items-center gap-4">
          {/* Year Readout + Play */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleTogglePlayTime}
              aria-label={isPlayingTime ? t('globe.pauseTimeline') : t('globe.playTimeline')}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer"
            >
              {isPlayingTime ? (
                <Pause className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
              )}
            </button>
            <div className="min-w-[96px]">
              <div className="font-editorial text-xl font-semibold leading-none tracking-tight text-museum-ink tabular-nums">
                {timeMode === 'all' || activeYear === null ? `${MIN_YEAR}–${maxYear}` : activeYear}
              </div>
              <div className="mt-0.5 text-[10px] text-museum-muted">
                {t('globe.scrubberStats', {
                  styles: visibleStyles.length,
                  cities: clusters.length,
                  arcs: arcs.length,
                })}
              </div>
            </div>
          </div>

          {/* Range Slider */}
          <div className="flex flex-1 items-center gap-2.5">
            <span className="font-mono text-[10px] text-museum-muted">
              {MIN_YEAR}
            </span>
            <input
              type="range"
              min={MIN_YEAR}
              max={maxYear}
              value={activeYear ?? maxYear}
              aria-label={isEn ? 'Timeline year' : '时间轴年份'}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-400"
            />
            <span className="font-mono text-[10px] text-museum-muted">
              {maxYear}
            </span>
          </div>

          {/* Mode Toggle */}
          <div className="flex items-center gap-1 shrink-0 rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[10.5px]">
            {(
              [
                { id: 'cumulative', labelKey: 'globe.timeCumulative' },
                { id: 'window', labelKey: 'globe.timeWindow' },
                { id: 'all', labelKey: 'globe.timeAll' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setIsPlayingTime(false);
                  setTimeMode(m.id);
                  if (m.id === 'all') setActiveYear(null);
                  else if (activeYear === null) setActiveYear(1976);
                }}
                className={`rounded-full px-2.5 py-0.5 transition-colors cursor-pointer ${
                  timeMode === m.id
                    ? 'bg-amber-400/22 text-amber-100 border border-amber-300/45'
                    : 'text-museum-muted hover:text-museum-ink border border-transparent'
                }`}
              >
                {t(m.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {/* Era Quick-Jumps & Legend Hint */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {ERA_BOOKMARKS.map((era) => {
              const active =
                era.mode === 'all'
                  ? timeMode === 'all'
                  : timeMode !== 'all' && activeYear === era.year;
              return (
                <button
                  key={era.labelKey}
                  type="button"
                  onClick={() => handleEraBookmark(era.year, era.mode)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-300/50 bg-amber-500/15 text-amber-100'
                      : 'border-white/8 bg-white/[0.02] text-museum-muted hover:text-museum-ink hover:bg-white/[0.06]'
                  }`}
                >
                  {t(era.labelKey)}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline text-[10px] text-museum-muted/80">
            {t('globe.dragHint')}
          </span>
        </div>
      </div>
    </div>
  );
};
