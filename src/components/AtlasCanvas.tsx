import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Filter,
  Layers,
  Minus,
  Music,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { AtlasData, EdgeKind, MoveDNA, StyleNode } from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';
import { useLanguage } from '../i18n/LanguageContext';
import type { UiKey } from '../i18n/ui';

export interface AtlasCanvasProps {
  data: AtlasData;
  selectedStyleId: string | null;
  highlightStyleIds?: string[];
  onSelectStyle: (styleId: string | null) => void;
  onOpenMove: (moveId: string) => void;
  groovePlayer: GroovePlayerState;
}

// ---------- World Coordinate System ----------
const YEAR0 = 1900;
const YEAR1 = 2026;
const X0 = 280;
const PX = 24.5;
const WORLD_W = Math.round(X0 + (YEAR1 - YEAR0) * PX + 260);

const BAND_TOP = 92;
const BAND_STEP = 38;
const BAR_H = 30;
const MUSIC_TRACKS = 9; // tracks 0..8
const MUSIC_BAND_END = BAND_TOP + MUSIC_TRACKS * BAND_STEP;

const LANE_START = MUSIC_BAND_END + 48; // 482
const LANE_H = 138;
const TRACK_Y = [10, 50, 90];
const NODE_H = 38;
const LANES_COUNT = 13;
const LANES_END = LANE_START + LANES_COUNT * LANE_H;

const MOVE_ROW_Y = LANES_END + 34;
const MOVE_CARD_W = 240;
const MOVE_CARD_H = 74;
const WORLD_H = MOVE_ROW_Y + 140;

const xOf = (year: number) => X0 + (year - YEAR0) * PX;
const DECADES = [1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

const EDGE_META: Record<
  EdgeKind,
  { labelKey: UiKey; color: string; dash?: string; width: number }
> = {
  lineage: { labelKey: 'edge.lineage', color: '#E8E4DB', width: 1.8 },
  influence: { labelKey: 'edge.influence', color: '#8FA8DC', dash: '5 4', width: 1.45 },
  move_dna: { labelKey: 'edge.move_dna', color: '#C7A6FF', dash: '2 4', width: 1.75 },
  venue_overlap: { labelKey: 'edge.venue_overlap', color: '#5ED4B8', dash: '7 3 2 3', width: 1.55 },
  contrast: { labelKey: 'edge.contrast', color: '#F59E56', dash: '3 3', width: 1.7 },
  terminology: { labelKey: 'edge.terminology', color: '#A9B4C6', dash: '1.5 3.5', width: 1.4 },
};

const ALL_EDGE_KINDS: EdgeKind[] = [
  'lineage',
  'influence',
  'move_dna',
  'venue_overlap',
  'contrast',
  'terminology',
];

type ViewMode = '2d' | '2.5d';
type StrataFocus = 'all' | 'music' | 'lineage' | 'moves';

function nodeWidth(title: string, subtitle: string): number {
  const titleW = [...title].reduce((acc, ch) => acc + (ch.charCodeAt(0) > 127 ? 13 : 7.6), 0);
  const subW = [...subtitle].reduce((acc, ch) => acc + (ch.charCodeAt(0) > 127 ? 8.8 : 5.4), 0);
  return Math.max(138, Math.min(256, Math.round(Math.max(titleW, subW * 0.92) + 34)));
}

function truncate(str: string, maxLen: number): string {
  return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
}

export const AtlasCanvas: React.FC<AtlasCanvasProps> = ({
  data,
  selectedStyleId,
  highlightStyleIds,
  onSelectStyle,
  onOpenMove,
  groovePlayer,
}) => {
  const { isEn, t } = useLanguage();
  const [transform, setTransform] = useState({ x: -1150, y: -320, scale: 0.72 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  // Measure viewport (start at 0x0 so goHome waits for real container dimensions)
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });

  // Pointer drag / pinch state
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number; midX: number; midY: number; tx: number; ty: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  // Modes & Filters
  const [viewMode, setViewMode] = useState<ViewMode>('2d');
  const [strataFocus, setStrataFocus] = useState<StrataFocus>('all');
  const [hoveredStyleId, setHoveredStyleId] = useState<string | null>(null);
  const [activeMusicId, setActiveMusicId] = useState<string | null>(null);
  const [hoveredMoveId, setHoveredMoveId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [familyDrawerOpen, setFamilyDrawerOpen] = useState(false);
  const [selectedFamilyIds, setSelectedFamilyIds] = useState<Set<string>>(new Set());
  const [enabledEdgeKinds, setEnabledEdgeKinds] = useState<Set<EdgeKind>>(
    () => new Set(ALL_EDGE_KINDS)
  );

  // Measure viewport
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setStageSize({ w: width, h: height });
        }
      }
    });
    ro.observe(el);
    if (el.clientWidth > 0 && el.clientHeight > 0) {
      setStageSize({ w: el.clientWidth, h: el.clientHeight });
    }
    return () => ro.disconnect();
  }, []);

  // Precomputed lookup maps & node geometry
  const laneOrderById = useMemo(() => {
    const map = new Map<string, number>();
    data.lanes.forEach((l) => map.set(l.id, l.order));
    return map;
  }, [data.lanes]);

  const sortedLanes = useMemo(
    () => [...data.lanes].sort((a, b) => a.order - b.order),
    [data.lanes]
  );

  const familyById = useMemo(
    () => new Map(data.families.map((f) => [f.id, f])),
    [data.families]
  );

  const pioneerById = useMemo(
    () => new Map(data.pioneers.map((p) => [p.id, p])),
    [data.pioneers]
  );

  const nodePositions = useMemo(() => {
    const map = new Map<
      string,
      { node: StyleNode; x: number; y: number; w: number; h: number; cx: number; cy: number }
    >();
    data.styles.forEach((node) => {
      const laneOrder = laneOrderById.get(node.lane) ?? 0;
      const trackIdx = Math.max(0, Math.min(2, node.track));
      const x = Math.round(xOf(node.year));
      const y = LANE_START + laneOrder * LANE_H + TRACK_Y[trackIdx];
      const w = nodeWidth(node.title, node.subtitle);
      map.set(node.id, { node, x, y, w, h: NODE_H, cx: x + w / 2, cy: y + NODE_H / 2 });
    });
    return map;
  }, [data.styles, laneOrderById]);

  const musicPositions = useMemo(() => {
    return data.music.map((m) => {
      const x = Math.round(xOf(m.from));
      const w = Math.max(96, Math.round(xOf(m.to) - x));
      const y = BAND_TOP + m.track * BAND_STEP;
      return { music: m, x, y, w, h: BAR_H, cx: x + w / 2, cy: y + BAR_H / 2 };
    });
  }, [data.music]);

  const musicPosById = useMemo(() => {
    return new Map(musicPositions.map((p) => [p.music.id, p]));
  }, [musicPositions]);

  // Position the 6 Move DNA cards horizontally near their connected styles, with collision separation
  const movePositions = useMemo(() => {
    const raw = data.moves.map((move) => {
      const xs: number[] = [];
      move.styleIds.forEach((id) => {
        const pos = nodePositions.get(id);
        if (pos) xs.push(pos.cx);
      });
      const avgX = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : WORLD_W * 0.5;
      return { move, desiredX: avgX };
    });
    raw.sort((a, b) => a.desiredX - b.desiredX);
    const effectiveCardW = viewMode === '2.5d' ? MOVE_CARD_W + 40 : MOVE_CARD_W;
    const minGap = viewMode === '2.5d' ? effectiveCardW + 170 : effectiveCardW + 30;
    const minX = X0 + 20;
    const maxX = WORLD_W - effectiveCardW - 60;
    const placed: Array<{ move: MoveDNA; x: number; y: number; w: number; h: number; cx: number }> =
      [];
    for (const item of raw) {
      let x = Math.max(minX, Math.min(maxX, item.desiredX - effectiveCardW / 2));
      if (placed.length > 0) {
        const prev = placed[placed.length - 1];
        if (x < prev.x + minGap) x = prev.x + minGap;
      }
      placed.push({
        move: item.move,
        x,
        y: MOVE_ROW_Y,
        w: effectiveCardW,
        h: MOVE_CARD_H,
        cx: x + effectiveCardW / 2,
      });
    }
    if (placed.length > 0 && placed[placed.length - 1].x > maxX) {
      placed[placed.length - 1].x = maxX;
      for (let i = placed.length - 2; i >= 0; i--) {
        if (placed[i].x > placed[i + 1].x - minGap) {
          placed[i].x = Math.max(minX, placed[i + 1].x - minGap);
        }
      }
      for (const item of placed) {
        item.cx = item.x + effectiveCardW / 2;
      }
    }
    return placed;
  }, [data.moves, nodePositions, viewMode]);

  // Focus & camera presets
  const fitAll = useCallback(() => {
    const scaleX = (stageSize.w - 40) / WORLD_W;
    const scaleY = (stageSize.h - 110) / WORLD_H;
    const scale = Math.max(0.28, Math.min(0.85, Math.min(scaleX, scaleY)));
    setTransform({
      scale,
      x: (stageSize.w - WORLD_W * scale) / 2,
      y: (stageSize.h - WORLD_H * scale) / 2 + 24,
    });
  }, [stageSize.w, stageSize.h]);

  const goHome = useCallback(() => {
    // Frame the energetic 1955–1995 heart of the atlas
    const scale = stageSize.w < 768 ? 0.44 : 0.66;
    const targetYear = 1978;
    const targetY = LANE_START + 5.2 * LANE_H;
    setTransform({
      scale,
      x: stageSize.w * 0.52 - xOf(targetYear) * scale,
      y: stageSize.h * 0.52 - targetY * scale,
    });
  }, [stageSize.w, stageSize.h]);

  const didInitRef = useRef(false);
  useEffect(() => {
    if (!didInitRef.current && stageSize.w > 0 && stageSize.h > 0) {
      didInitRef.current = true;
      goHome();
    }
  }, [stageSize.w, stageSize.h, goHome]);

  const focusStyle = useCallback(
    (styleId: string) => {
      const pos = nodePositions.get(styleId);
      if (!pos) return;
      const nextScale = Math.max(0.75, Math.min(1.05, transform.scale < 0.6 ? 0.8 : transform.scale));
      setTransform({
        scale: nextScale,
        x: stageSize.w * 0.42 - pos.cx * nextScale,
        y: stageSize.h * 0.52 - pos.cy * nextScale,
      });
    },
    [nodePositions, stageSize.w, stageSize.h, transform.scale]
  );

  // Switch cleanly to 2.5D overview framing
  const handleToggleViewMode = useCallback(
    (mode: ViewMode) => {
      setViewMode(mode);
      if (mode === '2.5d') {
        const fitScale = Math.max(0.28, Math.min(0.46, (stageSize.w * 0.88) / WORLD_W));
        setTransform({
          scale: fitScale,
          x: (stageSize.w - WORLD_W * fitScale) / 2 + 24,
          y: (stageSize.h - WORLD_H * fitScale) / 2 + 28,
        });
      } else {
        setStrataFocus('all');
        goHome();
      }
    },
    [stageSize.w, stageSize.h, goHome]
  );

  // Zoom helper around viewport center
  const zoomBy = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const rect = stageRef.current?.getBoundingClientRect();
      const px = clientX !== undefined && rect ? clientX - rect.left : stageSize.w / 2;
      const py = clientY !== undefined && rect ? clientY - rect.top : stageSize.h / 2;

      setTransform((prev) => {
        const nextScale = Math.max(0.24, Math.min(1.8, prev.scale * factor));
        const ratio = nextScale / prev.scale;
        return {
          scale: nextScale,
          x: px - (px - prev.x) * ratio,
          y: py - (py - prev.y) * ratio,
        };
      });
    },
    [stageSize.w, stageSize.h]
  );

  // Wheel zoom listener (non-passive so we can preventDefault)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomBy(factor, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // Pointer drag & two-finger pinch-zoom handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-canvas-ui="true"],[data-node-interactive="true"]')) return;

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        scale: transform.scale,
        midX,
        midY,
        tx: transform.x,
        ty: transform.y,
      };
      dragRef.current.active = false;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
      return;
    }

    if (activePointersRef.current.size > 2) return;

    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: transform.x,
      originY: transform.y,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failure
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const ps = pinchStartRef.current;
      const nextScale = Math.max(0.28, Math.min(1.65, ps.scale * (dist / ps.dist)));
      const worldX = (ps.midX - ps.tx) / ps.scale;
      const worldY = (ps.midY - ps.ty) / ps.scale;
      setTransform({
        scale: nextScale,
        x: midX - worldX * nextScale,
        y: midY - worldY * nextScale,
      });
      return;
    }

    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    setTransform((prev) => ({
      ...prev,
      x: dragRef.current.originX + dx,
      y: dragRef.current.originY + dy,
    }));
  };

  const releasePointer = (e: React.PointerEvent<HTMLDivElement>, allowDeselect: boolean) => {
    const wasTracked = activePointersRef.current.delete(e.pointerId);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }

    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      dragRef.current = {
        active: true,
        moved: true,
        startX: remaining.x,
        startY: remaining.y,
        originX: transform.x,
        originY: transform.y,
      };
      return;
    }

    const wasMoved = dragRef.current.moved;
    const wasActive = dragRef.current.active;
    dragRef.current.active = false;
    setIsDragging(false);

    if (allowDeselect && wasTracked && wasActive && !wasMoved) {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-node-interactive="true"]')) {
        onSelectStyle(null);
        setActiveMusicId(null);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => releasePointer(e, true);
  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => releasePointer(e, false);

  // Search results
  const searchResults = useMemo(() => {
    const normalizeText = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const q = normalizeText(searchQuery.trim());
    if (!q) return [];
    return data.styles
      .filter((s) => {
        const linkedPioneers = (s.pioneerIds ?? []).flatMap((pid) => {
          const p = pioneerById.get(pid);
          return p ? [p.name, p.cnName ?? ''] : [];
        });
        const hay = normalizeText(
          [
            s.title,
            s.subtitle,
            s.yearLabel,
            String(s.year),
            s.geo?.city ?? '',
            s.geo?.country ?? '',
            ...(s.pioneers ?? []),
            ...linkedPioneers,
          ].join(' '),
        );
        return hay.includes(q);
      })
      .slice(0, 8);
  }, [data.styles, pioneerById, searchQuery]);

  // Determine active highlight sets
  const focusId = hoveredStyleId ?? selectedStyleId;

  const activeMusicBar = useMemo(
    () => (activeMusicId ? data.music.find((m) => m.id === activeMusicId) ?? null : null),
    [activeMusicId, data.music]
  );

  const activeMusicLinkedCount = useMemo(
    () =>
      activeMusicId
        ? data.styles.filter((s) => s.musicIds.includes(activeMusicId)).length
        : 0,
    [activeMusicId, data.styles]
  );

  const relatedStyleIds = useMemo(() => {
    const set = new Set<string>();
    if (highlightStyleIds?.length) {
      highlightStyleIds.forEach((id) => set.add(id));
    }
    if (activeMusicId) {
      data.styles.forEach((s) => {
        if (s.musicIds.includes(activeMusicId)) set.add(s.id);
      });
    }
    if (hoveredMoveId) {
      const move = data.moves.find((m) => m.id === hoveredMoveId);
      move?.styleIds.forEach((id) => set.add(id));
    }
    if (focusId) {
      set.add(focusId);
      data.edges.forEach((e) => {
        if (!enabledEdgeKinds.has(e.kind)) return;
        if (e.source === focusId) set.add(e.target);
        if (e.target === focusId) set.add(e.source);
      });
    }
    return set;
  }, [
    highlightStyleIds,
    activeMusicId,
    hoveredMoveId,
    focusId,
    data.styles,
    data.moves,
    data.edges,
    enabledEdgeKinds,
  ]);

  const hasSpotlight =
    Boolean(focusId) ||
    Boolean(activeMusicId) ||
    Boolean(hoveredMoveId) ||
    Boolean(highlightStyleIds?.length);

  const hasFamilyFilter = selectedFamilyIds.size > 0;

  // Toggle helpers
  const toggleEdgeKind = (kind: EdgeKind) => {
    setEnabledEdgeKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  const toggleFamily = (familyId: string) => {
    setSelectedFamilyIds((prev) => {
      const next = new Set(prev);
      if (next.has(familyId)) next.delete(familyId);
      else next.add(familyId);
      return next;
    });
  };

  // Curated edges visible under filter
  const visibleEdges = useMemo(
    () => data.edges.filter((e) => enabledEdgeKinds.has(e.kind)),
    [data.edges, enabledEdgeKinds]
  );

  // Active 2.5D vertical pillars linking Music <-> Lineage <-> Move DNA
  const activePillars = useMemo(() => {
    if (viewMode !== '2.5d') return [];
    const pillars: Array<{
      key: string;
      x: number;
      y: number;
      color: string;
      fromZ: number;
      toZ: number;
      label?: string;
    }> = [];

    if (selectedStyleId) {
      const sPos = nodePositions.get(selectedStyleId);
      if (sPos) {
        const famColor = familyById.get(sPos.node.family)?.color ?? '#F4F1EA';
        // Connect down to music bars
        sPos.node.musicIds.forEach((mid) => {
          const mPos = musicPosById.get(mid);
          if (mPos) {
            pillars.push({
              key: `sm-${mid}`,
              x: sPos.cx,
              y: sPos.cy,
              color: mPos.music.color,
              fromZ: -90,
              toZ: 0,
            });
          }
        });
        // Connect up to move DNA cards
        data.moves
          .filter((mv) => mv.styleIds.includes(selectedStyleId))
          .forEach((mv) => {
            pillars.push({
              key: `smv-${mv.id}`,
              x: sPos.cx,
              y: sPos.cy,
              color: famColor,
              fromZ: 0,
              toZ: 95,
              label: mv.title,
            });
          });
      }
    } else if (activeMusicId) {
      data.styles
        .filter((s) => s.musicIds.includes(activeMusicId))
        .forEach((s) => {
          const sPos = nodePositions.get(s.id);
          if (sPos) {
            pillars.push({
              key: `ms-${s.id}`,
              x: sPos.cx,
              y: sPos.cy,
              color: activeMusicBar?.color ?? '#E8B04B',
              fromZ: -90,
              toZ: 0,
            });
          }
        });
    } else if (hoveredMoveId) {
      const mv = data.moves.find((m) => m.id === hoveredMoveId);
      mv?.styleIds.forEach((sid) => {
        const sPos = nodePositions.get(sid);
        if (sPos) {
          pillars.push({
            key: `mvs-${sid}`,
            x: sPos.cx,
            y: sPos.cy,
            color: '#C7A6FF',
            fromZ: 0,
            toZ: 95,
          });
        }
      });
    }
    return pillars;
  }, [
    viewMode,
    selectedStyleId,
    activeMusicId,
    activeMusicBar,
    hoveredMoveId,
    nodePositions,
    musicPosById,
    familyById,
    data.moves,
    data.styles,
  ]);

  // Curved path builder between two nodes
  const buildEdgePath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (Math.abs(dx) < 35) {
      const bend = Math.max(40, Math.abs(dy) * 0.25);
      return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 + bend} ${y2}, ${x2} ${y2}`;
    }
    const c1x = x1 + dx * 0.48;
    const c2x = x2 - dx * 0.48;
    return `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
  };

  // Visibility opacities for 2.5D focus
  const musicOpacity = viewMode === '2.5d' && strataFocus !== 'all' && strataFocus !== 'music' ? 0.16 : 1;
  const lineageOpacity =
    viewMode === '2.5d' && strataFocus !== 'all' && strataFocus !== 'lineage' ? 0.16 : 1;
  const movesOpacity = viewMode === '2.5d' && strataFocus !== 'all' && strataFocus !== 'moves' ? 0.16 : 1;

  const isGuideMinimized = Boolean(selectedStyleId) || Boolean(activeMusicId) || transform.scale < 0.4;

  // Render helper for the SVG style nodes + edges
  const renderLineageSvg = () => (
    <svg
      width={WORLD_W}
      height={viewMode === '2.5d' ? WORLD_H : WORLD_H}
      viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
      className="block select-none"
    >
      {/* Subtle Decade Grid */}
      {DECADES.map((yr) => {
        const x = xOf(yr);
        return (
          <g key={yr}>
            <line
              x1={x}
              y1={BAND_TOP - 22}
              x2={x}
              y2={LANES_END}
              stroke="rgba(255,255,255,0.045)"
              strokeWidth={yr % 20 === 0 ? 1.2 : 0.8}
              strokeDasharray={yr % 20 === 0 ? undefined : '4 8'}
            />
            {viewMode === '2.5d' && (
              <text
                x={x + 6}
                y={LANE_START - 14}
                fill="rgba(200,210,230,0.45)"
                fontSize="14"
                fontWeight="600"
              >
                {yr}
              </text>
            )}
          </g>
        );
      })}

      {/* Music Band Backdrop (only in 2D mode; 2.5D renders it on its own Z plane) */}
      {viewMode === '2d' && (
        <g>
          <rect
            x={X0 - 16}
            y={BAND_TOP - 16}
            width={WORLD_W - X0 - 40}
            height={MUSIC_BAND_END - BAND_TOP + 22}
            rx={14}
            fill="rgba(20, 24, 38, 0.48)"
            stroke="rgba(255,255,255,0.06)"
          />
          {musicPositions.map(({ music, x, y, w, h }) => {
            const isSelected = activeMusicId === music.id;
            const isPlayingThis =
              groovePlayer.isPlaying &&
              music.groovePreset !== undefined &&
              groovePlayer.activePreset === music.groovePreset &&
              (groovePlayer.activeSourceId === null || groovePlayer.activeSourceId === music.id);
            return (
              <g
                key={music.id}
                data-node-interactive="true"
                className="cursor-pointer transition-opacity duration-200"
                style={{
                  opacity: activeMusicId && !isSelected ? 0.35 : 1,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMusicId((prev) => (prev === music.id ? null : music.id));
                }}
              >
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={8}
                  fill={isSelected || isPlayingThis ? `${music.color}36` : `${music.color}1C`}
                  stroke={music.color}
                  strokeOpacity={isSelected || isPlayingThis ? 0.95 : 0.42}
                  strokeWidth={isSelected || isPlayingThis ? 1.8 : 1}
                />
                <text
                  x={x + 11}
                  y={y + h / 2 + 4.5}
                  fill={isSelected || isPlayingThis ? '#FFFDF8' : '#E2E6F0'}
                  fontSize="11.8"
                  fontWeight="600"
                >
                  {truncate(music.title, Math.max(8, Math.floor((w - 50) / 7.5)))}
                </text>
                {music.groovePreset && w > 125 && (
                  <text
                    x={x + w - 10}
                    y={y + h / 2 + 4}
                    textAnchor="end"
                    fill={isPlayingThis ? '#FFE1A3' : 'rgba(230,235,245,0.68)'}
                    fontSize="10"
                    fontWeight="600"
                  >
                    {isPlayingThis ? t('atlas.musicPlayHint') : `♪ ${music.bpmRange[0]}–${music.bpmRange[1]}`}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* Horizontal Lane Bands */}
      {sortedLanes.map((lane, i) => {
        const y = LANE_START + i * LANE_H;
        return (
          <g key={lane.id}>
            <rect
              x={0}
              y={y}
              width={WORLD_W}
              height={LANE_H}
              fill={i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.004)'}
            />
            <line
              x1={0}
              y1={y + LANE_H}
              x2={WORLD_W}
              y2={y + LANE_H}
              stroke="rgba(255,255,255,0.055)"
              strokeWidth={1}
            />
            {viewMode === '2.5d' && (
              <text
                x={26}
                y={y + LANE_H / 2 + 5}
                fill="rgba(236, 232, 224, 0.78)"
                fontSize="14"
                fontWeight="600"
              >
                {isEn ? lane.en : lane.cn}
              </text>
            )}
          </g>
        );
      })}

      {/* Semantic Edges */}
      <g>
        {visibleEdges.map((edge) => {
          const s = nodePositions.get(edge.source);
          const t = nodePositions.get(edge.target);
          if (!s || !t) return null;
          const meta = EDGE_META[edge.kind];
          const isHl =
            focusId !== null && (edge.source === focusId || edge.target === focusId);
          const isDim = hasSpotlight && !isHl;

          const forward = s.cx <= t.cx;
          const x1 = forward ? s.x + s.w : s.x;
          const x2 = forward ? t.x : t.x + t.w;
          const y1 = s.cy;
          const y2 = t.cy;

          return (
            <g key={edge.id}>
              <path
                d={buildEdgePath(x1, y1, x2, y2)}
                fill="none"
                stroke={meta.color}
                strokeWidth={isHl ? meta.width + 1 : meta.width}
                strokeDasharray={meta.dash}
                strokeLinecap="round"
                opacity={isDim ? 0.06 : isHl ? 0.96 : 0.34}
                style={{ transition: 'opacity 180ms ease, stroke-width 180ms ease' }}
              />
              {isHl && (
                <>
                  <circle cx={x1} cy={y1} r={3.2} fill={meta.color} />
                  <circle cx={x2} cy={y2} r={3.6} fill={meta.color} />
                </>
              )}
            </g>
          );
        })}
      </g>

      {/* Style Nodes */}
      <g>
        {Array.from(nodePositions.values()).map(({ node, x, y, w, h }) => {
          const famColor = familyById.get(node.family)?.color ?? '#A9B4C6';
          const isSelected = selectedStyleId === node.id;
          const isHovered = hoveredStyleId === node.id;
          const matchesFamily = !hasFamilyFilter || selectedFamilyIds.has(node.family);
          const inSpotlight = !hasSpotlight || relatedStyleIds.has(node.id);
          const isDim = !matchesFamily || !inSpotlight;
          const hasControversy = Boolean(node.controversy);

          return (
            <g
              key={node.id}
              data-node-interactive="true"
              role="button"
              tabIndex={0}
              aria-label={node.title}
              className="cursor-pointer outline-none focus-visible:opacity-100"
              style={{
                opacity: isDim ? 0.14 : 1,
                transition: 'opacity 180ms ease',
              }}
              onMouseEnter={() => setHoveredStyleId(node.id)}
              onMouseLeave={() => setHoveredStyleId((prev) => (prev === node.id ? null : prev))}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStyle(node.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectStyle(node.id);
                }
              }}
            >
              {/* Soft selection glow */}
              {(isSelected || isHovered) && (
                <rect
                  x={x - 3}
                  y={y - 3}
                  width={w + 6}
                  height={h + 6}
                  rx={12}
                  fill="none"
                  stroke={famColor}
                  strokeOpacity={isSelected ? 0.55 : 0.35}
                  strokeWidth={isSelected ? 3 : 2}
                />
              )}
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={9}
                fill={isSelected ? '#1C2233' : '#121622'}
                stroke={famColor}
                strokeOpacity={isSelected ? 1 : isHovered ? 0.85 : 0.48}
                strokeWidth={isSelected ? 1.9 : 1.15}
              />
              {/* Left accent pill */}
              <rect
                x={x + 1}
                y={y + 7}
                width={3.5}
                height={h - 14}
                rx={2}
                fill={famColor}
                opacity={0.9}
              />
              <text
                x={x + 12}
                y={y + 16.5}
                fill="#F4F1EA"
                fontSize="12.6"
                fontWeight="600"
              >
                {node.title}
              </text>
              <text
                x={x + 12}
                y={y + 30.5}
                fill="#8E98AE"
                fontSize="9.8"
                fontWeight="500"
              >
                {truncate(
                  node.subtitle.includes(node.yearLabel)
                    ? node.subtitle
                    : `${node.yearLabel} · ${node.subtitle}`,
                  28,
                )}
              </text>
              {hasControversy && (
                <circle
                  cx={x + w - 10}
                  cy={y + 10}
                  r={3.2}
                  fill="#F59E56"
                >
                  <title>
                    {isEn
                      ? 'Historical debate / naming contrast'
                      : '包含历史争议 / 同名辨析说明'}
                  </title>
                </circle>
              )}
            </g>
          );
        })}
      </g>

      {/* Bottom Movement DNA Row (2D mode only; 2.5D renders this on Z=+95px floating plane) */}
      {viewMode === '2d' && (
        <g>
          <line
            x1={X0 - 16}
            y1={MOVE_ROW_Y - 18}
            x2={WORLD_W - 40}
            y2={MOVE_ROW_Y - 18}
            stroke="rgba(199,166,255,0.22)"
            strokeDasharray="6 6"
          />
          {movePositions.map(({ move, x, y, w, h, cx }) => {
            const isHovered = hoveredMoveId === move.id;
            return (
              <g
                key={move.id}
                data-node-interactive="true"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMoveId(move.id)}
                onMouseLeave={() => setHoveredMoveId((prev) => (prev === move.id ? null : prev))}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenMove(move.id);
                }}
              >
                {/* Thin vertical connectors up to styles when hovered */}
                {isHovered &&
                  move.styleIds.map((sid) => {
                    const pos = nodePositions.get(sid);
                    if (!pos) return null;
                    return (
                      <line
                        key={sid}
                        x1={cx}
                        y1={y}
                        x2={pos.cx}
                        y2={pos.y + pos.h}
                        stroke="#C7A6FF"
                        strokeOpacity={0.55}
                        strokeWidth={1.3}
                        strokeDasharray="3 4"
                      />
                    );
                  })}
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={12}
                  fill={isHovered ? '#231C38' : '#161424'}
                  stroke="#C7A6FF"
                  strokeOpacity={isHovered ? 0.95 : 0.4}
                  strokeWidth={isHovered ? 1.8 : 1.1}
                />
                <text x={x + 12} y={y + 20} fill="#C7A6FF" fontSize="10" fontWeight="600">
                  {t('atlas.moveDnaLabel')} · {t('atlas.moveDnaSub')}
                </text>
                <text x={x + 12} y={y + 40} fill="#F5F2EB" fontSize="12.5" fontWeight="600">
                  {truncate(move.title, 18)}
                </text>
                <text x={x + 12} y={y + 58} fill="#9D96B8" fontSize="10">
                  {truncate(move.tagline, 24)}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );

  // Sticky 2D Lane Labels & Ruler values
  const visibleTicks = DECADES.map((yr) => ({
    yr,
    screenX: xOf(yr) * transform.scale + transform.x,
  }));

  const isCompactLabels = transform.scale < 0.56;

  return (
    <div
      ref={stageRef}
      className={`relative h-full w-full overflow-hidden bg-[#0B0D13] select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      style={{
        backgroundImage: 'radial-gradient(1200px 720px at 46% 38%, #121728 0%, #0B0D13 74%)',
        touchAction: 'none',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* ---------------- Canvas Viewport ---------------- */}
      {viewMode === '2d' ? (
        <div
          className="absolute top-0 left-0 origin-top-left will-change-transform"
          style={{
            width: WORLD_W,
            height: WORLD_H,
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          }}
        >
          {renderLineageSvg()}
        </div>
      ) : (
        /* 2.5D Strata Perspective View */
        <div
          className="absolute inset-0 overflow-hidden"
          style={{
            perspective: '1800px',
            perspectiveOrigin: '50% 42%',
          }}
        >
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{
              width: WORLD_W,
              height: WORLD_H,
              transformStyle: 'preserve-3d',
              transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale}) rotateX(46deg) rotateZ(-8deg)`,
              transition: isDragging ? 'none' : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Plane 1: Bottom Music & Groove Glass Floor (Z = -90px) */}
            <div
              className="absolute inset-0 rounded-3xl border border-[#E8B04B]/25 bg-[#0D101B]/72 shadow-2xl"
              style={{
                transform: 'translateZ(-90px)',
                opacity: musicOpacity,
                transition: 'opacity 280ms ease',
                boxShadow: '0 0 80px rgba(232, 176, 75, 0.08)',
              }}
            >
              <div className="px-8 pt-6 text-[18px] font-semibold tracking-[0.25em] text-[#E8B04B]/80">
                LAYER 01 · {t('atlas.musicBandLabel')}
              </div>
              {musicPositions.map(({ music, x, y, w, h }) => {
                const isSelected = activeMusicId === music.id;
                const isPlayingThis =
                  groovePlayer.isPlaying &&
                  music.groovePreset !== undefined &&
                  groovePlayer.activePreset === music.groovePreset &&
                  (groovePlayer.activeSourceId === null ||
                    groovePlayer.activeSourceId === music.id);
                return (
                  <button
                    key={music.id}
                    type="button"
                    data-node-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMusicId((prev) => (prev === music.id ? null : music.id));
                    }}
                    className="absolute flex items-center justify-between rounded-lg border px-3 text-left transition hover:brightness-125"
                    style={{
                      left: x,
                      top: y + 40,
                      width: w,
                      height: h + 14,
                      backgroundColor:
                        isSelected || isPlayingThis ? `${music.color}40` : `${music.color}1E`,
                      borderColor: music.color,
                      boxShadow:
                        isSelected || isPlayingThis ? `0 0 24px ${music.color}66` : undefined,
                    }}
                  >
                    <span className="truncate text-[13px] font-semibold text-[#FFFDF8]">
                      {music.title}
                    </span>
                    {music.groovePreset && w > 120 && (
                      <span className="ml-2 shrink-0 text-[11px] font-medium text-[#FFE6B0]">
                        {isPlayingThis ? t('atlas.musicPlayShort') : `${music.bpmRange[0]}–${music.bpmRange[1]}`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Plane 2: Middle Time × City Lineage Layer (Z = 0px) */}
            <div
              className="absolute inset-0 rounded-3xl border border-white/15 bg-[#0F1320]/62"
              style={{
                transform: 'translateZ(0px)',
                opacity: lineageOpacity,
                transition: 'opacity 280ms ease',
              }}
            >
              {renderLineageSvg()}
            </div>

            {/* Plane 3: Top Movement DNA Floating Layer (Z = +95px) */}
            <div
              className="pointer-events-none absolute inset-0 rounded-3xl border border-[#C7A6FF]/28 bg-[#18132B]/22"
              style={{
                transform: 'translateZ(95px)',
                opacity: movesOpacity,
                transition: 'opacity 280ms ease',
                boxShadow: '0 0 90px rgba(199, 166, 255, 0.08)',
              }}
            >
              <div className="px-8 pt-6 text-[18px] font-semibold tracking-[0.25em] text-[#C7A6FF]/90">
                {t('atlas.layer03Header')}
              </div>
              {movePositions.map(({ move, x, w }) => {
                const isHovered = hoveredMoveId === move.id;
                const y = LANE_START + 220;
                return (
                  <button
                    key={move.id}
                    type="button"
                    data-node-interactive="true"
                    onMouseEnter={() => setHoveredMoveId(move.id)}
                    onMouseLeave={() =>
                      setHoveredMoveId((prev) => (prev === move.id ? null : prev))
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenMove(move.id);
                    }}
                    className="pointer-events-auto absolute rounded-2xl border p-4 text-left backdrop-blur-md transition hover:-translate-y-1"
                    style={{
                      left: x,
                      top: y,
                      width: w,
                      minHeight: 144,
                      background: isHovered
                        ? 'linear-gradient(145deg, rgba(48,34,79,0.92), rgba(20,18,34,0.92))'
                        : 'linear-gradient(145deg, rgba(30,22,52,0.84), rgba(16,16,28,0.84))',
                      borderColor: isHovered ? '#D8C2FF' : 'rgba(199,166,255,0.48)',
                      boxShadow: isHovered
                        ? '0 22px 60px rgba(199,166,255,0.32)'
                        : '0 16px 40px rgba(0,0,0,0.48)',
                    }}
                  >
                    <div className="text-[11px] font-semibold tracking-widest text-[#C7A6FF]">
                      MOVE DNA
                    </div>
                    <div className="font-editorial mt-2 text-[18px] leading-snug font-bold text-[#F7F3FF]">
                      {move.title}
                    </div>
                    <div className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-[#CFC6E4]">
                      {move.tagline}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Vertical Glowing Connector Pillars linking Z layers */}
            {activePillars.map((p) => {
              const height = Math.abs(p.toZ - p.fromZ);
              const midZ = (p.fromZ + p.toZ) / 2;
              return (
                <div
                  key={p.key}
                  className="pointer-events-none absolute"
                  style={{
                    left: p.x,
                    top: p.y,
                    width: 2,
                    height,
                    marginLeft: -1,
                    marginTop: -height / 2,
                    background: `linear-gradient(180deg, ${p.color}, rgba(255,255,255,0.95), ${p.color})`,
                    boxShadow: `0 0 14px ${p.color}`,
                    transform: `translateZ(${midZ}px) rotateX(90deg)`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- Sticky 2D Left Lane Labels ---------------- */}
      {viewMode === '2d' && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 overflow-hidden"
          style={{
            width: isCompactLabels ? 168 : 226,
            background:
              'linear-gradient(90deg, rgba(11,13,19,0.96) 0%, rgba(11,13,19,0.88) 72%, rgba(11,13,19,0) 100%)',
          }}
        >
          {/* Music band label */}
          <div
            className="absolute left-0 flex flex-col justify-center pl-4 md:pl-5"
            style={{
              transform: `translateY(${((BAND_TOP + MUSIC_BAND_END) / 2) * transform.scale + transform.y - 22}px)`,
              height: 44,
            }}
          >
            <span className="text-[12.5px] font-semibold text-[#E8B04B]">
              {t('atlas.musicBandLabel')}
            </span>
            {!isCompactLabels && (
              <span className="text-[9px] tracking-[0.14em] text-[#8E897D]">
                {t('atlas.musicBandSub')}
              </span>
            )}
          </div>
          {/* Lanes labels */}
          {sortedLanes.map((lane, i) => {
            const centerY = (LANE_START + i * LANE_H + LANE_H / 2) * transform.scale + transform.y;
            if (centerY < -60 || centerY > stageSize.h + 60) return null;
            return (
              <div
                key={lane.id}
                className="absolute left-0 flex flex-col justify-center pl-4 md:pl-5"
                style={{
                  transform: `translateY(${centerY - 22}px)`,
                  height: 44,
                }}
              >
                {!isCompactLabels && (
                  <span className="text-[9.5px] font-semibold tracking-wider text-[#5B657C]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                )}
                <span
                  className={`font-semibold whitespace-nowrap text-[#EEF0F6] ${
                    isCompactLabels ? 'text-[11.5px]' : 'text-[13px]'
                  }`}
                >
                  {isEn ? lane.en : lane.cn}
                </span>
                {!isCompactLabels && (
                  <span className="text-[8px] tracking-[0.12em] whitespace-nowrap text-[#6F7990]">
                    {isEn ? lane.cn : lane.en}
                  </span>
                )}
              </div>
            );
          })}
          {/* Move DNA row label */}
          <div
            className="absolute left-0 flex flex-col justify-center pl-4 md:pl-5"
            style={{
              transform: `translateY(${(MOVE_ROW_Y + MOVE_CARD_H / 2) * transform.scale + transform.y - 22}px)`,
              height: 44,
            }}
          >
            <span className="text-[12px] font-semibold text-[#C7A6FF]">
              {t('atlas.moveDnaLabel')}
            </span>
            {!isCompactLabels && (
              <span className="text-[8.5px] tracking-[0.14em] text-[#8E82A8]">
                {t('atlas.moveDnaSub')}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ---------------- Sticky 2D Top Year Ruler ---------------- */}
      {viewMode === '2d' && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-7 overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,13,19,0.94) 0%, rgba(11,13,19,0.6) 60%, rgba(11,13,19,0) 100%)',
          }}
        >
          {visibleTicks.map(({ yr, screenX }) => {
            if (screenX < 180 || screenX > stageSize.w + 40) return null;
            return (
              <div
                key={yr}
                className="absolute top-0 flex h-7 items-center border-l border-white/20 pl-1.5 text-[11px] font-medium tracking-wider text-[#98A2B8]"
                style={{ transform: `translateX(${screenX}px)` }}
              >
                {yr}
              </div>
            );
          })}
        </div>
      )}

      {/* ---------------- Top Floating Control Strip ---------------- */}
      <div
        data-canvas-ui="true"
        className="pointer-events-none absolute inset-x-3 top-9 z-30 flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap md:inset-x-5"
      >
        {/* Left: Search + Edge & Family Filters */}
        <div className="pointer-events-auto flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Search Input */}
            <div className="relative">
              <div className="flex h-9 items-center gap-1.5 rounded-xl border border-white/12 bg-[#111521]/88 px-2.5 backdrop-blur-md">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#8B95AC]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  placeholder={t('atlas.searchPlaceholder')}
                  className="w-28 bg-transparent text-[12px] text-[#F4F1EA] placeholder-[#7B859B] outline-none sm:w-40 md:w-48"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-[#8B95AC] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute left-0 z-50 mt-1.5 w-72 overflow-hidden rounded-xl border border-white/12 bg-[#121622]/96 py-1 shadow-2xl backdrop-blur-xl">
                  {searchResults.map((s) => {
                    const fColor = familyById.get(s.family)?.color ?? '#A9B4C6';
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onSelectStyle(s.id);
                          focusStyle(s.id);
                          setSearchQuery('');
                          setSearchFocused(false);
                        }}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-white/8"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: fColor }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12.5px] font-medium text-[#F4F1EA]">
                            {s.title}
                          </div>
                          <div className="truncate text-[10.5px] text-[#8E98AE]">
                            {s.subtitle.includes(s.yearLabel)
                              ? s.subtitle
                              : `${s.yearLabel} · ${s.subtitle}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Family Filter Toggle */}
            <button
              type="button"
              onClick={() => setFamilyDrawerOpen((prev) => !prev)}
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[11.5px] font-medium backdrop-blur-md transition ${
                familyDrawerOpen || hasFamilyFilter
                  ? 'border-[#E8B04B]/45 bg-[#E8B04B]/16 text-[#F9E3B5]'
                  : 'border-white/12 bg-[#111521]/85 text-[#C6CEE0] hover:border-white/25 hover:bg-[#191F30]'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>
                {t('atlas.familyFilter')}
                {hasFamilyFilter ? ` (${selectedFamilyIds.size})` : ''}
              </span>
            </button>
          </div>

          {/* Semantic Edge Filters */}
          <div className="hidden flex-wrap items-center gap-1 md:flex">
            {ALL_EDGE_KINDS.map((kind) => {
              const meta = EDGE_META[kind];
              const active = enabledEdgeKinds.has(kind);
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => toggleEdgeKind(kind)}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] backdrop-blur-md transition ${
                    active
                      ? 'border-white/18 bg-[#121622]/88 text-[#E8ECF4]'
                      : 'border-white/8 bg-[#0D1018]/65 text-[#687288] line-through'
                  }`}
                >
                  <svg width="16" height="6" viewBox="0 0 16 6" className="shrink-0">
                    <line
                      x1="0"
                      y1="3"
                      x2="16"
                      y2="3"
                      stroke={active ? meta.color : '#555E72'}
                      strokeWidth={1.8}
                      strokeDasharray={meta.dash}
                    />
                  </svg>
                  <span>{t(meta.labelKey)}</span>
                </button>
              );
            })}
          </div>

          {/* Collapsible Family Filter Chips */}
          {familyDrawerOpen && (
            <div className="flex max-w-[min(540px,calc(100vw-24px))] flex-wrap items-center gap-1.5 rounded-xl border border-white/12 bg-[#111521]/92 p-2 backdrop-blur-xl">
              {data.families.map((fam) => {
                const active = selectedFamilyIds.has(fam.id);
                return (
                  <button
                    key={fam.id}
                    type="button"
                    onClick={() => toggleFamily(fam.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                      active
                        ? 'border-white/35 bg-white/12 text-white'
                        : 'border-white/10 bg-white/3 text-[#A9B3C7] hover:bg-white/8'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: fam.color }}
                    />
                    <span>{fam.name}</span>
                  </button>
                );
              })}
              {hasFamilyFilter && (
                <button
                  type="button"
                  onClick={() => setSelectedFamilyIds(new Set())}
                  className="ml-1 rounded-full px-2 py-1 text-[10.5px] text-[#E8B04B] hover:bg-white/5"
                >
                  {t('atlas.clearFilters')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: 2D/2.5D Toggle + Zoom Controls */}
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            {/* 2D <-> 2.5D Strata Switcher */}
            <div className="flex h-9 items-center rounded-xl border border-white/12 bg-[#111521]/88 p-0.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => handleToggleViewMode('2d')}
                className={`h-full rounded-[9px] px-2.5 text-[11.5px] font-medium transition ${
                  viewMode === '2d'
                    ? 'bg-white/14 text-[#F4F1EA]'
                    : 'text-[#8F99AF] hover:text-[#DDE3EE]'
                }`}
              >
                {t('atlas.view2d')}
              </button>
              <button
                type="button"
                onClick={() => handleToggleViewMode('2.5d')}
                className={`flex h-full items-center gap-1 rounded-[9px] px-2.5 text-[11.5px] font-medium transition ${
                  viewMode === '2.5d'
                    ? 'bg-[#C7A6FF]/22 text-[#F3EAFF]'
                    : 'text-[#8F99AF] hover:text-[#DDE3EE]'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>{t('atlas.view25d')}</span>
              </button>
            </div>

            {/* Zoom Controls (compact and visible on mobile too) */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => zoomBy(0.84)}
                title={t('atlas.zoomOut')}
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/12 bg-[#111521]/88 text-[#DDE3EE] backdrop-blur-md transition hover:border-white/25 hover:bg-[#1B2030]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => zoomBy(1.18)}
                title={t('atlas.zoomIn')}
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/12 bg-[#111521]/88 text-[#DDE3EE] backdrop-blur-md transition hover:border-white/25 hover:bg-[#1B2030]"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goHome}
                className="h-9 rounded-xl border border-white/12 bg-[#111521]/88 px-3 text-[11.5px] font-medium text-[#DDE3EE] backdrop-blur-md transition hover:border-white/25 hover:bg-[#1B2030]"
              >
                {t('atlas.home')}
              </button>
              <button
                type="button"
                onClick={fitAll}
                className="h-9 rounded-xl border border-white/12 bg-[#111521]/88 px-3 text-[11.5px] font-medium text-[#DDE3EE] backdrop-blur-md transition hover:border-white/25 hover:bg-[#1B2030]"
              >
                {t('atlas.fitAll')}
              </button>
            </div>
          </div>

          {/* 2.5D Layer Focus Buttons */}
          {viewMode === '2.5d' && (
            <div className="flex items-center gap-1 rounded-full border border-[#C7A6FF]/25 bg-[#121120]/88 p-0.5 backdrop-blur-md">
              {(
                [
                  { id: 'all', label: t('atlas.layerAll') },
                  { id: 'music', label: t('atlas.layerMusic') },
                  { id: 'lineage', label: t('atlas.layerLineage') },
                  { id: 'moves', label: t('atlas.layerMoves') },
                ] as Array<{ id: StrataFocus; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStrataFocus(item.id)}
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition ${
                    strataFocus === item.id
                      ? 'bg-[#C7A6FF]/28 text-[#F7F2FF]'
                      : 'text-[#9A93B2] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ---------------- Floating Active Music Bar Pill ---------------- */}
      {activeMusicBar && (
        <div
          data-canvas-ui="true"
          className="absolute bottom-5 left-1/2 z-20 flex w-[92%] max-w-[520px] -translate-x-1/2 items-start gap-3 rounded-2xl border border-white/14 bg-[#101420]/94 p-3.5 shadow-2xl shadow-black/65 backdrop-blur-xl"
        >
          <div
            className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl"
            style={{
              backgroundColor: `${activeMusicBar.color}24`,
              color: activeMusicBar.color,
            }}
          >
            <Music className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-editorial text-[15px] font-semibold text-[#F4F1EA]">
                {activeMusicBar.title}
              </span>
              <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10.5px] text-[#C6CEE0]">
                {activeMusicBar.bpmRange[0]}–{activeMusicBar.bpmRange[1]} BPM
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#9EA7BC]">
              {activeMusicLinkedCount > 0
                ? t('atlas.musicHighlightNote', { sig: activeMusicBar.rhythmSignature })
                : t('atlas.musicContextOnly', { sig: activeMusicBar.rhythmSignature })}
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#C4CCD9]">
              {activeMusicBar.description}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={() => setActiveMusicId(null)}
              aria-label={t('atlas.closeMusicInfo')}
              className="text-[#7E88A0] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            {activeMusicBar.groovePreset && (
              <button
                type="button"
                onClick={() =>
                  groovePlayer.toggle(
                    activeMusicBar.groovePreset!,
                    GROOVE_PRESETS[activeMusicBar.groovePreset!].defaultBpm,
                    activeMusicBar.id,
                  )
                }
                className={`mt-1 flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                  groovePlayer.isPlaying &&
                  groovePlayer.activePreset === activeMusicBar.groovePreset &&
                  (groovePlayer.activeSourceId === null ||
                    groovePlayer.activeSourceId === activeMusicBar.id)
                    ? 'border-[#E8B04B]/65 bg-[#E8B04B]/24 text-[#FCE2A8]'
                    : 'border-white/18 bg-white/8 text-[#F4F1EA] hover:bg-white/16'
                }`}
                title={
                  isEn
                    ? GROOVE_PRESETS[activeMusicBar.groovePreset].enName
                    : GROOVE_PRESETS[activeMusicBar.groovePreset].name
                }
              >
                {groovePlayer.isPlaying &&
                groovePlayer.activePreset === activeMusicBar.groovePreset &&
                (groovePlayer.activeSourceId === null ||
                  groovePlayer.activeSourceId === activeMusicBar.id) ? (
                  <>
                    <Square className="h-2.5 w-2.5 fill-current" />
                    <span>{t('sheet.stopBeat')}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-2.5 w-2.5 fill-current" />
                    <span>{t('atlas.previewDrums')}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ---------------- Bottom-Left Reading Guide ---------------- */}
      <div
        data-canvas-ui="true"
        className={`pointer-events-none absolute bottom-4 left-4 z-10 hidden transition-all duration-300 md:block ${
          isGuideMinimized
            ? 'max-w-[260px] rounded-full border border-white/10 bg-[#0E1119]/84 px-3.5 py-1.5'
            : 'max-w-[350px] rounded-2xl border border-white/10 bg-[#0E1119]/90 p-3.5 shadow-xl shadow-black/45'
        } backdrop-blur-md`}
      >
        {isGuideMinimized ? (
          <div className="flex items-center gap-1.5 text-[11px] text-[#8F99AF]">
            <Sparkles className="h-3 w-3 text-[#C7A6FF]" />
            <span>{t('atlas.readGuideCompact')}</span>
          </div>
        ) : (
          <div>
            <div className="font-editorial text-[13.5px] font-semibold text-[#F4F1EA]">
              {t('atlas.readGuideTitle')}
            </div>
            <p className="mt-1.5 text-[11.5px] leading-[1.68] text-[#9AA4B8]">
              {t('atlas.readGuideBody')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
