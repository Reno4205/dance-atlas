import React, { useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeInstance } from 'globe.gl';
import * as THREE from 'three';
import * as topojson from 'topojson-client';
import countriesTopo from 'world-atlas/countries-110m.json';
import usStatesTopo from 'us-atlas/states-10m.json';
import {
  Compass,
  Globe as GlobeIcon,
  Pause,
  Play,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { AtlasData, Edge, EdgeKind, PioneerProfile, StyleNode } from '../types/atlas';
import type { GroovePlayerState } from '../audio/grooveEngine';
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
}

interface GlobeArcDatum {
  id: string;
  edge: Edge;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
  label: string;
  isActive: boolean;
  isDimmed: boolean;
  stroke: number;
}

interface BorderPath {
  points: Array<{ lat: number; lng: number }>;
}

interface AnchorPoint {
  x: number;
  y: number;
}

interface CalloutPlacement {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  height: number;
  isRight: boolean;
  cardEdgeX: number;
  cardEdgeY: number;
}

const CALLOUT_WIDTH = 392;
const CALLOUT_GAP = 56;
const CALLOUT_MARGIN = 16;
const CALLOUT_TOP_SAFE = 96;
const CALLOUT_BOTTOM_CLEARANCE = 142;

const MIN_YEAR = 1900;
const MAX_YEAR = 2025;
const INITIAL_POV = { lat: 24, lng: -76, altitude: 1.75 };

const REGION_PRESETS = [
  { id: 'global', label: '全球全景', pov: { lat: 24, lng: -58, altitude: 2.15 } },
  { id: 'north-america', label: '北美 / 美国', pov: { lat: 37.5, lng: -95, altitude: 1.05 } },
  { id: 'caribbean', label: '古巴与加勒比', pov: { lat: 20.5, lng: -76, altitude: 0.72 } },
  { id: 'africa-sa', label: '非洲与南美', pov: { lat: 0, lng: -24, altitude: 1.75 } },
  { id: 'eurasia', label: '东亚与欧洲', pov: { lat: 43, lng: 60, altitude: 1.85 } },
] as const;

const ERA_BOOKMARKS: Array<{ label: string; year: number | null; mode: TimeMode }> = [
  { label: '全部', year: null, mode: 'all' },
  { label: '1910 非洲与古巴', year: 1910, mode: 'cumulative' },
  { label: '1947 舞厅时代', year: 1947, mode: 'cumulative' },
  { label: '1973 街头爆发', year: 1973, mode: 'cumulative' },
  { label: '1976 Popping/Funk', year: 1976, mode: 'cumulative' },
  { label: '1988 俱乐部浪潮', year: 1988, mode: 'cumulative' },
];

const EDGE_COLOR_MAP: Record<EdgeKind, string> = {
  lineage: '#F4F1EA',
  move_dna: '#C084FC',
  contrast: '#FB923C',
  venue_overlap: '#34D399',
  influence: '#60A5FA',
  terminology: '#94A3B8',
};

const EDGE_FILTER_ITEMS: Array<{ kind: EdgeKind; label: string }> = [
  { kind: 'lineage', label: '师承' },
  { kind: 'influence', label: '影响' },
  { kind: 'move_dna', label: '动作基因' },
  { kind: 'venue_overlap', label: '同场' },
  { kind: 'contrast', label: '同名辨析' },
];

const DEFAULT_ENABLED_EDGE_KINDS: EdgeKind[] = [
  'lineage',
  'influence',
  'move_dna',
  'venue_overlap',
  'contrast',
  'terminology',
];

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

function parseCityLabel(city: string): { cn: string; en: string } {
  const parts = city.split('·').map((s) => s.trim());
  const cn = parts[0] || city;
  let en = parts[1] ?? '';
  en = en
    .replace(/,\s*(CA|NYC|IL|MI|LA|TN|Bahia)$/i, '')
    .replace(/\s*\/\s*UDC$/i, '')
    .replace(/\s*\/\s*Jackson$/i, '')
    .replace(/^Los Angeles$/i, 'LA')
    .replace(/^Rio de Janeiro$/i, 'Rio')
    .replace(/^Ile-Ife\s*\/\s*Lagos$/i, 'Ile-Ife')
    .trim();
  return { cn, en };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(232,176,75,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const GlobeAtlas: React.FC<GlobeAtlasProps> = ({
  data,
  selectedStyleId,
  highlightStyleIds,
  onSelectStyle,
  onOpenMove,
  groovePlayer,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<GlobeInstance | null>(null);

  const [timeMode, setTimeMode] = useState<TimeMode>('all');
  const [activeYear, setActiveYear] = useState<number | null>(null);
  const [isPlayingTime, setIsPlayingTime] = useState(false);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [activeRegionId, setActiveRegionId] = useState<string>('global');
  const [enabledEdgeKinds, setEnabledEdgeKinds] = useState<Set<EdgeKind>>(
    () => new Set<EdgeKind>(DEFAULT_ENABLED_EDGE_KINDS),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [anchorPoint, setAnchorPoint] = useState<AnchorPoint | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const familyById = useMemo(
    () => new Map(data.families.map((f) => [f.id, f])),
    [data.families],
  );
  const styleById = useMemo(
    () => new Map(data.styles.map((s) => [s.id, s])),
    [data.styles],
  );
  const highlightSet = useMemo(() => new Set(highlightStyleIds ?? []), [highlightStyleIds]);

  const stylesWithGeo = useMemo(
    () => data.styles.filter((s) => Boolean(s.geo && typeof s.geo.lat === 'number' && typeof s.geo.lng === 'number')),
    [data.styles],
  );

  // Static topojson geometry computed once
  const countryFeatures = useMemo(() => buildCountryFeatures(), []);
  const usStatePaths = useMemo(() => buildUsStatePaths(), []);

  // Keep selectedClusterId in sync when selectedStyleId changes externally
  useEffect(() => {
    if (!selectedStyleId) return;
    const style = styleById.get(selectedStyleId);
    if (style?.geo?.clusterId) {
      setSelectedClusterId(style.geo.clusterId);
    }
  }, [selectedStyleId, styleById]);

  // Visible styles given time scrubber
  const visibleStyles = useMemo(() => {
    if (timeMode === 'all' || activeYear === null) return stylesWithGeo;
    if (timeMode === 'cumulative') {
      return stylesWithGeo.filter((s) => s.year <= activeYear);
    }
    return stylesWithGeo.filter((s) => Math.abs(s.year - activeYear) <= 8);
  }, [stylesWithGeo, timeMode, activeYear]);

  const visibleStyleIdSet = useMemo(
    () => new Set(visibleStyles.map((s) => s.id)),
    [visibleStyles],
  );

  // Effective selected cluster
  const effectiveSelectedClusterId = useMemo(() => {
    if (selectedClusterId) return selectedClusterId;
    if (selectedStyleId) return styleById.get(selectedStyleId)?.geo?.clusterId ?? null;
    return null;
  }, [selectedClusterId, selectedStyleId, styleById]);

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
      const selectedInCluster = selectedStyleId
        ? sorted.find((s) => s.id === selectedStyleId)
        : undefined;
      const leadStyle = selectedInCluster ?? sorted[0];
      const geo = leadStyle.geo!;
      const color = familyById.get(leadStyle.family)?.color ?? '#E8B04B';
      const hasBirthPulse =
        activeYear !== null &&
        timeMode !== 'all' &&
        sorted.some((s) => Math.abs(s.year - activeYear) <= 5);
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
        isSelected: clusterId === effectiveSelectedClusterId,
        isHighlighted: sorted.some((s) => highlightSet.has(s.id)),
      });
    }
    return result;
  }, [visibleStyles, selectedStyleId, familyById, activeYear, timeMode, effectiveSelectedClusterId, highlightSet]);

  // Pulsing rings for selected city OR cities born near activeYear
  const rings = useMemo(() => {
    return clusters.filter((c) => c.isSelected || c.isHighlighted || c.hasBirthPulse);
  }, [clusters]);

  // Cross-cluster arcs
  const arcs = useMemo<GlobeArcDatum[]>(() => {
    const hasSelection = Boolean(selectedStyleId || effectiveSelectedClusterId);
    const items: GlobeArcDatum[] = [];
    for (const edge of data.edges ?? []) {
      if (!enabledEdgeKinds.has(edge.kind)) continue;
      if (!visibleStyleIdSet.has(edge.source) || !visibleStyleIdSet.has(edge.target)) continue;
      const src = styleById.get(edge.source);
      const tgt = styleById.get(edge.target);
      if (!src?.geo || !tgt?.geo) continue;
      if (src.geo.clusterId === tgt.geo.clusterId) continue;

      const isActive = Boolean(
        (selectedStyleId && (edge.source === selectedStyleId || edge.target === selectedStyleId)) ||
          (effectiveSelectedClusterId &&
            (src.geo.clusterId === effectiveSelectedClusterId ||
              tgt.geo.clusterId === effectiveSelectedClusterId)),
      );
      const isDimmed = hasSelection && !isActive;
      const baseColor = EDGE_COLOR_MAP[edge.kind] ?? '#60A5FA';

      items.push({
        id: edge.id,
        edge,
        startLat: src.geo.lat,
        startLng: src.geo.lng,
        endLat: tgt.geo.lat,
        endLng: tgt.geo.lng,
        color: isDimmed ? hexToRgba(baseColor, 0.16) : isActive ? baseColor : hexToRgba(baseColor, 0.72),
        label: `${src.geo.city} (${src.title}) → ${tgt.geo.city} (${tgt.title})`,
        isActive,
        isDimmed,
        stroke: isActive ? 0.95 : isDimmed ? 0.25 : 0.48,
      });
    }
    return items;
  }, [
    data.edges,
    enabledEdgeKinds,
    visibleStyleIdSet,
    styleById,
    selectedStyleId,
    effectiveSelectedClusterId,
  ]);

  // Search results (cities, styles, CN/EN names, AND pioneers)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const pioneersById = new Map<string, PioneerProfile>(
      (data.pioneers ?? []).map((p) => [p.id, p]),
    );
    const hits: Array<{
      style: StyleNode;
      matchedPioneer?: string;
      score: number;
    }> = [];

    for (const s of stylesWithGeo) {
      let score = 0;
      let matchedPioneer: string | undefined;
      const title = s.title.toLowerCase();
      const subtitle = (s.subtitle ?? '').toLowerCase();
      const city = (s.geo?.city ?? '').toLowerCase();
      const country = (s.geo?.country ?? '').toLowerCase();
      const venue = (s.geo?.venue ?? '').toLowerCase();

      if (title.includes(q)) score += 6;
      if (city.includes(q)) score += 5;
      if (subtitle.includes(q)) score += 3;
      if (country.includes(q) || venue.includes(q)) score += 2;

      for (const pname of s.pioneers ?? []) {
        if (pname.toLowerCase().includes(q)) {
          score += 5;
          matchedPioneer = pname;
          break;
        }
      }
      if (!matchedPioneer) {
        for (const pid of s.pioneerIds ?? []) {
          const p = pioneersById.get(pid);
          if (
            p &&
            (p.name.toLowerCase().includes(q) || (p.cnName ?? '').toLowerCase().includes(q))
          ) {
            score += 6;
            matchedPioneer = p.cnName ? `${p.name}（${p.cnName}）` : p.name;
            break;
          }
        }
      }
      if (!matchedPioneer) {
        const rev = (data.pioneers ?? []).find(
          (p) =>
            (p.styleIds ?? []).includes(s.id) &&
            (p.name.toLowerCase().includes(q) || (p.cnName ?? '').toLowerCase().includes(q)),
        );
        if (rev) {
          score += 6;
          matchedPioneer = rev.cnName ? `${rev.name}（${rev.cnName}）` : rev.name;
        }
      }

      if (score > 0) hits.push({ style: s, matchedPioneer, score });
    }

    return hits
      .sort((a, b) => b.score - a.score || a.style.year - b.style.year)
      .slice(0, 10);
  }, [searchQuery, stylesWithGeo, data.pioneers]);

  // Ref-bridged selection handler so Globe listeners never hold stale closures
  const styleByIdRef = useRef(styleById);
  styleByIdRef.current = styleById;
  const flyAndSelectStyleRef = useRef<(style: StyleNode, altitude?: number) => void>(() => {});
  const selectClusterRef = useRef<(cluster: CityCluster) => void>(() => {});
  const activeClusterCoordsRef = useRef<{ lat: number; lng: number; clusterId: string } | null>(null);
  const syncRafRef = useRef<number | null>(null);
  const flyAnimRafRef = useRef<number | null>(null);

  const selectedClusterCoords = useMemo(() => {
    if (!effectiveSelectedClusterId) return null;
    const active = clusters.find((c) => c.clusterId === effectiveSelectedClusterId);
    if (active) {
      return { lat: active.lat, lng: active.lng, clusterId: active.clusterId };
    }
    const fallback = stylesWithGeo.find((s) => s.geo?.clusterId === effectiveSelectedClusterId);
    if (fallback?.geo) {
      return {
        lat: fallback.geo.lat,
        lng: fallback.geo.lng,
        clusterId: fallback.geo.clusterId,
      };
    }
    return null;
  }, [effectiveSelectedClusterId, clusters, stylesWithGeo]);

  activeClusterCoordsRef.current = selectedClusterCoords;

  const syncAnchorRef = useRef<() => void>(() => {});
  syncAnchorRef.current = () => {
    const globe = globeRef.current;
    const target = activeClusterCoordsRef.current;
    if (!globe || !target) {
      setAnchorPoint((prev) => (prev === null ? prev : null));
      return;
    }
    const coords = globe.getScreenCoords(target.lat, target.lng, 0.025);
    if (!coords || !Number.isFinite(coords.x) || !Number.isFinite(coords.y)) {
      return;
    }
    setAnchorPoint((prev) => {
      if (prev && Math.abs(prev.x - coords.x) <= 0.5 && Math.abs(prev.y - coords.y) <= 0.5) {
        return prev;
      }
      return { x: coords.x, y: coords.y };
    });
  };

  const scheduleSyncRef = useRef<() => void>(() => {});
  scheduleSyncRef.current = () => {
    if (syncRafRef.current !== null) return;
    syncRafRef.current = window.requestAnimationFrame(() => {
      syncRafRef.current = null;
      syncAnchorRef.current();
    });
  };

  flyAndSelectStyleRef.current = (style: StyleNode, altitude = 0.85) => {
    if (style.geo) {
      if (timeMode === 'cumulative' && activeYear !== null && style.year > activeYear) {
        setActiveYear(style.year);
      } else if (
        timeMode === 'window' &&
        activeYear !== null &&
        Math.abs(style.year - activeYear) > 8
      ) {
        setTimeMode('all');
        setActiveYear(null);
      }
      setSelectedClusterId(style.geo.clusterId);
      globeRef.current?.pointOfView(
        { lat: style.geo.lat, lng: style.geo.lng, altitude },
        900,
      );
    }
    onSelectStyle(style.id);
  };

  selectClusterRef.current = (cluster: CityCluster) => {
    setSelectedClusterId(cluster.clusterId);
    onSelectStyle(cluster.leadStyle.id);
    globeRef.current?.pointOfView(
      { lat: cluster.lat, lng: cluster.lng, altitude: 0.85 },
      900,
    );
  };

  const handleSelectStyleFromPanel = (styleId: string) => {
    const st = styleById.get(styleId);
    if (st?.geo?.clusterId && st.geo.clusterId === effectiveSelectedClusterId) {
      onSelectStyle(styleId);
      return;
    }
    if (st) {
      flyAndSelectStyleRef.current(st, 0.85);
    } else {
      onSelectStyle(styleId);
    }
  };

  const handleClosePanel = () => {
    setSelectedClusterId(null);
    setAnchorPoint(null);
    onSelectStyle(null);
  };

  // Mount Globe ONCE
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
      .polygonAltitude(0.008)
      .polygonsTransitionDuration(0)
      .pathsData(usStatePaths)
      .pathPoints('points')
      .pathPointLat('lat')
      .pathPointLng('lng')
      .pathPointAlt(0.011)
      .pathColor(() => 'rgba(232, 176, 75, 0.22)')
      .pathStroke(0.45)
      .pathTransitionDuration(0)
      .pointLat('lat')
      .pointLng('lng')
      .pointAltitude((d) => {
        const c = d as CityCluster;
        return Math.min(0.055, 0.016 + c.count * 0.004 + (c.isSelected ? 0.014 : 0));
      })
      .pointRadius((d) => {
        const c = d as CityCluster;
        return c.isSelected ? 0.58 : Math.min(0.5, 0.28 + c.count * 0.045);
      })
      .pointColor((d) => {
        const c = d as CityCluster;
        return c.isSelected ? '#E8B04B' : c.color;
      })
      .pointLabel((d) => {
        const c = d as CityCluster;
        return `<div style="padding:6px 10px;border-radius:10px;background:rgba(10,14,24,0.92);border:1px solid rgba(255,255,255,0.16);color:#f4f1ea;font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,0.45);"><strong>${escapeHtml(c.city)}</strong> · ${c.count} 种舞种<div style="font-size:10.5px;color:#9aa0ae;margin-top:2px;">${escapeHtml(c.leadStyle.title)} (${c.leadStyle.year})</div></div>`;
      })
      .onPointClick((d) => {
        selectClusterRef.current(d as CityCluster);
      })
      .ringLat('lat')
      .ringLng('lng')
      .ringColor((d: object) => {
        const c = d as CityCluster;
        const base = c.isSelected ? '#E8B04B' : c.color;
        return (t: number) => hexToRgba(base, Math.max(0, 1 - t));
      })
      .ringMaxRadius((d) => {
        const c = d as CityCluster;
        return c.isSelected ? 4.4 : 3.0;
      })
      .ringPropagationSpeed((d) => {
        const c = d as CityCluster;
        return c.isSelected ? 1.8 : 1.3;
      })
      .ringRepeatPeriod((d) => {
        const c = d as CityCluster;
        return c.isSelected ? 950 : 1400;
      })
      .arcStartLat('startLat')
      .arcStartLng('startLng')
      .arcEndLat('endLat')
      .arcEndLng('endLng')
      .arcColor('color')
      .arcStroke('stroke')
      .arcAltitudeAutoScale(0.36)
      .arcDashLength((d) => ((d as GlobeArcDatum).isActive ? 0.52 : 0.35))
      .arcDashGap((d) => ((d as GlobeArcDatum).isActive ? 0.18 : 0.42))
      .arcDashInitialGap(() => Math.random())
      .arcDashAnimateTime((d) => ((d as GlobeArcDatum).isActive ? 1600 : 2800))
      .arcLabel((d) => {
        const a = d as GlobeArcDatum;
        return `<div style="padding:5px 9px;border-radius:8px;background:rgba(10,14,24,0.92);border:1px solid rgba(255,255,255,0.14);color:#f4f1ea;font-size:11px;">${escapeHtml(a.label)}</div>`;
      })
      .onArcClick((d) => {
        const a = d as GlobeArcDatum;
        const tgt = styleByIdRef.current.get(a.edge.target);
        if (tgt) flyAndSelectStyleRef.current(tgt, 0.88);
      })
      .htmlLat('lat')
      .htmlLng('lng')
      .htmlAltitude((d) => {
        const c = d as CityCluster;
        return c.isSelected ? 0.046 : 0.026;
      })
      .htmlElement((d) => {
        const c = d as CityCluster;
        const LABEL_OFFSETS: Record<string, [number, number]> = {
          oakland: [-58, -24],
          fresno: [46, -4],
          'los-angeles': [44, 24],
          chicago: [-50, -18],
          detroit: [44, -24],
          memphis: [-42, 16],
          'new-orleans': [-18, 28],
          'jackson-atlanta': [48, 16],
          'nyc-bronx': [34, -42],
          'nyc-harlem': [-54, -18],
          'nyc-manhattan': [-58, 12],
          'nyc-brooklyn': [46, 22],
          havana: [-42, -22],
          matanzas: [44, 14],
          kingston: [-32, 22],
          'santo-domingo': [38, -16],
          london: [-28, -22],
          'germany-udc': [44, 10],
          yorubaland: [26, -32],
          lagos: [2, 24],
          accra: [-46, 10],
        };
        const [ox, oy] = LABEL_OFFSETS[c.clusterId] ?? [0, -16];
        const { cn, en } = parseCityLabel(c.city);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.title = c.count > 1 ? `${c.city} · ${c.count} 种舞` : `${c.city} · ${c.leadStyle.title}`;
        btn.style.pointerEvents = 'auto';
        btn.style.cursor = 'pointer';
        btn.style.display = 'inline-flex';
        btn.style.alignItems = 'center';
        btn.style.gap = '5px';
        btn.style.padding = c.isSelected ? '4px 8px' : '3px 7px';
        btn.style.borderRadius = '10px';
        btn.style.whiteSpace = 'nowrap';
        const baseTransform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
        btn.style.transform = baseTransform;
        btn.style.backdropFilter = 'blur(8px)';
        btn.style.transition =
          'transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease, background 160ms ease';
        btn.style.background = c.isSelected
          ? 'rgba(18, 24, 39, 0.96)'
          : 'rgba(9, 13, 24, 0.82)';
        btn.style.border = c.isSelected
          ? '1px solid rgba(232, 176, 75, 0.88)'
          : `1px solid ${hexToRgba(c.color, 0.44)}`;
        btn.style.boxShadow = c.isSelected
          ? '0 0 20px rgba(232, 176, 75, 0.45), 0 6px 18px rgba(0, 0, 0, 0.55)'
          : '0 4px 12px rgba(0, 0, 0, 0.45)';
        btn.style.zIndex = c.isSelected ? '12' : '1';
        btn.style.textAlign = 'left';

        const dot = document.createElement('span');
        dot.style.width = c.isSelected ? '6.5px' : '5.5px';
        dot.style.height = c.isSelected ? '6.5px' : '5.5px';
        dot.style.borderRadius = '9999px';
        dot.style.background = c.isSelected ? '#E8B04B' : c.color;
        dot.style.boxShadow = c.isSelected ? '0 0 8px rgba(232, 176, 75, 0.8)' : 'none';
        dot.style.flexShrink = '0';

        const labelStack = document.createElement('span');
        labelStack.style.display = 'flex';
        labelStack.style.flexDirection = 'column';
        labelStack.style.alignItems = 'flex-start';
        labelStack.style.lineHeight = '1';
        labelStack.style.gap = '1.5px';

        const cnLine = document.createElement('span');
        cnLine.textContent = cn;
        cnLine.style.fontSize = '10px';
        cnLine.style.fontWeight = '600';
        cnLine.style.color = c.isSelected ? '#FBF5E6' : '#F4F1EA';
        cnLine.style.lineHeight = '1.15';

        const enLine = document.createElement('span');
        enLine.textContent = en;
        enLine.style.fontSize = '8px';
        enLine.style.fontWeight = '500';
        enLine.style.color = c.isSelected ? '#E8D7B0' : '#94A3B8';
        enLine.style.lineHeight = '1.1';
        enLine.style.letterSpacing = '0.015em';

        labelStack.appendChild(cnLine);
        if (en) {
          labelStack.appendChild(enLine);
        }

        btn.appendChild(dot);
        btn.appendChild(labelStack);

        if (c.count > 1) {
          const badge = document.createElement('span');
          badge.textContent = String(c.count);
          badge.style.display = 'inline-flex';
          badge.style.alignItems = 'center';
          badge.style.justifyContent = 'center';
          badge.style.minWidth = '16px';
          badge.style.height = '16px';
          badge.style.padding = '0 4px';
          badge.style.marginLeft = '1px';
          badge.style.borderRadius = '9999px';
          badge.style.fontSize = '8.5px';
          badge.style.fontWeight = '700';
          badge.style.lineHeight = '1';
          badge.style.fontVariantNumeric = 'tabular-nums';
          badge.style.flexShrink = '0';
          badge.style.background = c.isSelected ? '#E8B04B' : hexToRgba(c.color, 0.25);
          badge.style.color = c.isSelected ? '#0B0F1A' : '#F4F1EA';
          badge.style.border = c.isSelected
            ? '1px solid #FDE68A'
            : `1px solid ${hexToRgba(c.color, 0.55)}`;
          btn.appendChild(badge);
        }

        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectClusterRef.current(c);
        });
        btn.addEventListener('mouseenter', () => {
          btn.style.transform = `${baseTransform} scale(1.07)`;
          btn.style.zIndex = '24';
          btn.style.borderColor = c.isSelected
            ? 'rgba(253, 230, 138, 0.95)'
            : hexToRgba(c.color, 0.85);
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.transform = baseTransform;
          btn.style.zIndex = c.isSelected ? '12' : '1';
          btn.style.borderColor = c.isSelected
            ? 'rgba(232, 176, 75, 0.88)'
            : hexToRgba(c.color, 0.44);
        });

        return btn;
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

    globe.pointOfView(INITIAL_POV, 0);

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

    return () => {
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

  // Reactive updates: points, rings, HTML labels, arcs
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.pointsData(clusters);
    globe.htmlElementsData(clusters);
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

  // Keep anchored callout position & leader line synced during fly-to animation
  useEffect(() => {
    if (flyAnimRafRef.current !== null) {
      window.cancelAnimationFrame(flyAnimRafRef.current);
      flyAnimRafRef.current = null;
    }
    if (!selectedClusterCoords) {
      setAnchorPoint(null);
      return;
    }
    syncAnchorRef.current();
    const start = performance.now();
    const duration = 960;
    const tick = (now: number) => {
      syncAnchorRef.current();
      if (now - start < duration) {
        flyAnimRafRef.current = window.requestAnimationFrame(tick);
      } else {
        flyAnimRafRef.current = null;
      }
    };
    flyAnimRafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (flyAnimRafRef.current !== null) {
        window.cancelAnimationFrame(flyAnimRafRef.current);
        flyAnimRafRef.current = null;
      }
    };
  }, [selectedClusterCoords?.clusterId, selectedClusterCoords?.lat, selectedClusterCoords?.lng]);

  // Time-lapse playback timer
  useEffect(() => {
    if (!isPlayingTime) return;
    const timer = window.setInterval(() => {
      setActiveYear((prev) => {
        const current = prev ?? MIN_YEAR;
        if (current >= MAX_YEAR) {
          setIsPlayingTime(false);
          return MAX_YEAR;
        }
        return current + 1;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [isPlayingTime]);

  const handleRegionJump = (preset: (typeof REGION_PRESETS)[number]) => {
    setActiveRegionId(preset.id);
    globeRef.current?.pointOfView(preset.pov, 950);
  };

  const handleResetView = () => {
    setActiveRegionId('global');
    globeRef.current?.pointOfView(INITIAL_POV, 950);
  };

  const handleTogglePlayTime = () => {
    if (isPlayingTime) {
      setIsPlayingTime(false);
      return;
    }
    if (timeMode === 'all' || activeYear === null || activeYear >= MAX_YEAR) {
      setTimeMode('cumulative');
      setActiveYear(MIN_YEAR);
    }
    setIsPlayingTime(true);
  };

  const handleSliderChange = (nextYear: number) => {
    setActiveYear(nextYear);
    if (timeMode === 'all') setTimeMode('cumulative');
  };

  const handleEraBookmark = (year: number | null, mode: TimeMode) => {
    setIsPlayingTime(false);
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

  const hasSpotlightOpen = Boolean(selectedStyleId || effectiveSelectedClusterId);
  const isDesktop = viewportSize.w >= 768;

  const calloutPlacement = useMemo<CalloutPlacement | null>(() => {
    if (!hasSpotlightOpen || !isDesktop) return null;
    const bottomSafe = Math.max(CALLOUT_TOP_SAFE + 260, viewportSize.h - CALLOUT_BOTTOM_CLEARANCE);
    const maxHeight = Math.max(260, bottomSafe - CALLOUT_TOP_SAFE);
    const height = Math.min(maxHeight, 560);

    const effectiveAnchor = anchorPoint ?? {
      x: viewportSize.w * 0.42,
      y: CALLOUT_TOP_SAFE + height * 0.5,
    };

    const isRight = effectiveAnchor.x < viewportSize.w * 0.5;
    const rawLeft = isRight
      ? effectiveAnchor.x + CALLOUT_GAP
      : effectiveAnchor.x - CALLOUT_GAP - CALLOUT_WIDTH;
    const left = Math.max(
      CALLOUT_MARGIN,
      Math.min(viewportSize.w - CALLOUT_WIDTH - CALLOUT_MARGIN, rawLeft),
    );
    const rawTop = effectiveAnchor.y - height / 2;
    const top = Math.max(
      CALLOUT_TOP_SAFE,
      Math.min(Math.max(CALLOUT_TOP_SAFE, bottomSafe - height), rawTop),
    );

    const cardEdgeX = isRight ? left : left + CALLOUT_WIDTH;
    const cardEdgeY = Math.min(Math.max(top + 32, effectiveAnchor.y), top + height - 32);

    return {
      left,
      top,
      width: CALLOUT_WIDTH,
      maxHeight,
      height,
      isRight,
      cardEdgeX,
      cardEdgeY,
    };
  }, [hasSpotlightOpen, isDesktop, anchorPoint, viewportSize]);

  const showLeaderLine = Boolean(
    hasSpotlightOpen &&
      isDesktop &&
      anchorPoint &&
      calloutPlacement &&
      anchorPoint.x >= -40 &&
      anchorPoint.x <= viewportSize.w + 40 &&
      anchorPoint.y >= -40 &&
      anchorPoint.y <= viewportSize.h + 40,
  );

  const selectedAccentColor = useMemo(() => {
    const c = clusters.find((item) => item.clusterId === effectiveSelectedClusterId);
    return c?.color ?? '#E8B04B';
  }, [clusters, effectiveSelectedClusterId]);

  const leaderPathD = useMemo(() => {
    if (!showLeaderLine || !anchorPoint || !calloutPlacement) return '';
    const x1 = anchorPoint.x;
    const y1 = anchorPoint.y;
    const x2 = calloutPlacement.cardEdgeX;
    const y2 = calloutPlacement.cardEdgeY;
    const midX = (x1 + x2) / 2;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${midX.toFixed(1)} ${y1.toFixed(1)}, ${midX.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }, [showLeaderLine, anchorPoint, calloutPlacement]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#060911] select-none">
      <style>{`
        @keyframes anchorRingPulse {
          0%, 100% { transform: scale(1); opacity: 0.9; }
          50% { transform: scale(1.65); opacity: 0.25; }
        }
        @keyframes calloutPopIn {
          0% { opacity: 0; transform: scale(0.92) translateY(6px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
      {/* Globe WebGL Canvas Container */}
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle radial vignette for depth */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(3,5,10,0.58)_100%)]" />

      {/* Top-Left Floating Glass Controls */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-col gap-2 md:top-4 md:left-4 md:right-auto md:max-w-[540px]">
        {/* Region Focus Pills + Reset */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-[#0b101d]/75 p-1.5 backdrop-blur-xl shadow-lg">
          <span className="hidden sm:inline-flex items-center gap-1 px-2 text-[10.5px] font-medium text-amber-200/85">
            <GlobeIcon className="h-3.5 w-3.5 text-amber-300" />
            <span>视角</span>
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
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleResetView}
            title="重置初始视角"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-museum-muted hover:text-museum-ink hover:border-white/25 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Search Input + Edge Kind Filters */}
        <div className="pointer-events-auto flex flex-col gap-1.5 sm:flex-row sm:flex-nowrap sm:items-center">
          <div className="relative w-full shrink-0 sm:w-[292px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-museum-muted" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setIsSearchFocused(false), 160)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜城市 / 舞种 / 人物（Boogaloo Sam）"
              className="w-full rounded-xl border border-white/12 bg-[#0b101d]/82 py-1.5 pl-8 pr-7 text-xs text-museum-ink placeholder:text-museum-muted/75 backdrop-blur-xl focus:border-amber-300/50 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-museum-muted hover:text-museum-ink cursor-pointer"
                aria-label="清除搜索"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Search Dropdown */}
            {isSearchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-72 w-80 overflow-y-auto rounded-xl border border-white/14 bg-[#0b101d]/96 p-1.5 shadow-2xl backdrop-blur-xl">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-museum-muted">未找到匹配的城市、舞种或人物</p>
                ) : (
                  searchResults.map(({ style, matchedPioneer }) => {
                    const color = familyById.get(style.family)?.color ?? '#E8B04B';
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          flyAndSelectStyleRef.current(style, 0.85);
                          setSearchQuery('');
                          setIsSearchFocused(false);
                        }}
                        className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="text-xs font-medium text-museum-ink truncate">
                              {style.title}
                            </span>
                            <span className="font-mono text-[10px] text-museum-muted">
                              {style.year}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10.5px] text-museum-muted truncate">
                            {style.geo?.city ?? '未知城市'}
                            {style.geo?.country ? ` · ${style.geo.country}` : ''}
                            {matchedPioneer ? ` · 人物：${matchedPioneer}` : ''}
                          </p>
                        </div>
                        <Compass className="h-3.5 w-3.5 shrink-0 text-amber-300/70 mt-0.5" />
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Edge Kind Filter Pills */}
          <div className="flex shrink-0 flex-nowrap items-center gap-1 rounded-xl border border-white/10 bg-[#0b101d]/72 px-1.5 py-1 backdrop-blur-xl">
            {EDGE_FILTER_ITEMS.map(({ kind, label }) => {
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
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle empty-geo guard if data isn't ready yet */}
      {stylesWithGeo.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="rounded-2xl border border-white/12 bg-[#0b101d]/85 px-5 py-3 text-xs text-museum-muted backdrop-blur-xl">
            正在等待地理坐标数据加载…
          </div>
        </div>
      )}

      {/* Dynamic SVG Leader Line & Pulsing City Anchor Ring (Desktop) */}
      {showLeaderLine && anchorPoint && calloutPlacement && (
        <svg
          className="pointer-events-none absolute inset-0 z-20 hidden h-full w-full md:block"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="atlas-leader-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={selectedAccentColor} stopOpacity="0.95" />
              <stop offset="100%" stopColor="#E8B04B" stopOpacity="0.7" />
            </linearGradient>
            <filter id="atlas-leader-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Soft glow path */}
          <path
            d={leaderPathD}
            fill="none"
            stroke="rgba(232, 176, 75, 0.25)"
            strokeWidth="4"
            strokeLinecap="round"
            filter="url(#atlas-leader-glow)"
          />
          {/* Crisp dashed leader path */}
          <path
            d={leaderPathD}
            fill="none"
            stroke="url(#atlas-leader-grad)"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          {/* Card edge connector dot */}
          <circle
            cx={calloutPlacement.cardEdgeX}
            cy={calloutPlacement.cardEdgeY}
            r="3.5"
            fill="#E8B04B"
            stroke="#0b0f1a"
            strokeWidth="1.5"
          />
          {/* Pulsing city anchor ring */}
          <g transform={`translate(${anchorPoint.x}, ${anchorPoint.y})`}>
            <circle
              r="11"
              fill="none"
              stroke={selectedAccentColor}
              strokeWidth="1.5"
              style={{
                transformOrigin: '0px 0px',
                animation: 'anchorRingPulse 1.8s ease-in-out infinite',
              }}
            />
            <circle
              r="6"
              fill="rgba(232, 176, 75, 0.22)"
              stroke="#FDE68A"
              strokeWidth="1.5"
            />
            <circle r="2.5" fill="#FBF5E6" />
          </g>
        </svg>
      )}

      {/* Anchored Floating Spotlight Callout Panel */}
      {hasSpotlightOpen && (
        <GlobeSpotlightPanel
          data={data}
          selectedStyleId={selectedStyleId}
          selectedClusterId={effectiveSelectedClusterId}
          activeYear={activeYear}
          calloutKey={effectiveSelectedClusterId ?? selectedStyleId ?? 'callout'}
          anchorPoint={anchorPoint}
          viewportSize={viewportSize}
          desktopPlacement={calloutPlacement}
          onClose={handleClosePanel}
          onSelectStyle={handleSelectStyleFromPanel}
          onOpenMove={onOpenMove}
          groovePlayer={groovePlayer}
        />
      )}

      {/* Bottom Cinematic Time Scrubber Dock */}
      <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 mx-auto max-w-4xl rounded-2xl border border-white/12 bg-[#0a0f1c]/82 px-3.5 py-2.5 backdrop-blur-xl shadow-[0_14px_40px_rgba(0,0,0,0.55)] md:bottom-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          {/* Year Readout + Play */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleTogglePlayTime}
              aria-label={isPlayingTime ? '暂停年份演进' : '播放年份演进'}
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
                {timeMode === 'all' || activeYear === null ? `${MIN_YEAR}–${MAX_YEAR}` : activeYear}
              </div>
              <div className="mt-0.5 text-[10px] text-museum-muted">
                {visibleStyles.length} 舞种 · {clusters.length} 城市 · {arcs.length} 跨城连线
              </div>
            </div>
          </div>

          {/* Range Slider */}
          <div className="flex flex-1 items-center gap-2.5">
            <span className="hidden sm:inline font-mono text-[10px] text-museum-muted">
              {MIN_YEAR}
            </span>
            <input
              type="range"
              min={MIN_YEAR}
              max={MAX_YEAR}
              value={activeYear ?? MAX_YEAR}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-400"
            />
            <span className="hidden sm:inline font-mono text-[10px] text-museum-muted">
              {MAX_YEAR}
            </span>
          </div>

          {/* Mode Toggle */}
          <div className="flex items-center gap-1 shrink-0 rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[10.5px]">
            {(
              [
                { id: 'cumulative', label: '累计' },
                { id: 'window', label: '切片 ±8年' },
                { id: 'all', label: '全部' },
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
                {m.label}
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
                  key={era.label}
                  type="button"
                  onClick={() => handleEraBookmark(era.year, era.mode)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-300/50 bg-amber-500/15 text-amber-100'
                      : 'border-white/8 bg-white/[0.02] text-museum-muted hover:text-museum-ink hover:bg-white/[0.06]'
                  }`}
                >
                  {era.label}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline text-[10px] text-museum-muted/80">
            拖拽旋转 · 滚轮缩放 · 点击发光城市查看人物与视频
          </span>
        </div>
      </div>
    </div>
  );
};
