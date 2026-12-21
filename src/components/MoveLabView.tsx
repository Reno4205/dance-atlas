import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Layers,
  MapPin,
  Pause,
  Play,
  Radio,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { AtlasData, MoveCategory, MoveComparison, MoveDNA } from '../types/atlas';
import {
  GROOVE_PRESETS,
  type GroovePlayerState,
  type GroovePresetId,
} from '../audio/grooveEngine';

export interface MoveLabViewProps {
  data: AtlasData;
  activeMoveId: string | null;
  onSelectMove: (moveId: string) => void;
  onViewInAtlas: (styleIds: string[]) => void;
  groovePlayer: GroovePlayerState;
}

const CATEGORY_META: Record<MoveCategory, { label: string; badgeClass: string }> = {
  footwork: {
    label: '脚步对照',
    badgeClass: 'bg-amber-500/12 text-amber-300 border-amber-400/25',
  },
  'isolation-wave': {
    label: '隔离与波浪',
    badgeClass: 'bg-cyan-500/12 text-cyan-300 border-cyan-400/25',
  },
  'groove-rhythm': {
    label: '律动与重拍',
    badgeClass: 'bg-emerald-500/12 text-emerald-300 border-emerald-400/25',
  },
  'history-contrast': {
    label: '同名辨析',
    badgeClass: 'bg-rose-500/12 text-rose-300 border-rose-400/25',
  },
};

const STEP_LABELS = [
  '1', 'e', '&', 'a',
  '2', 'e', '&', 'a',
  '3', 'e', '&', 'a',
  '4', 'e', '&', 'a',
];

function getInitialVideoSource(comp: MoveComparison): 'bilibili' | 'youtube' {
  if (comp.videos.bilibili?.bvid) return 'bilibili';
  if (comp.videos.youtube?.videoId) return 'youtube';
  return 'bilibili';
}

interface ComparisonCardProps {
  moveId: string;
  comp: MoveComparison;
  familyColor: string;
  familyName: string;
}

function ComparisonVideoCard({ moveId, comp, familyColor, familyName }: ComparisonCardProps) {
  const hasBili = Boolean(comp.videos.bilibili?.bvid);
  const hasYt = Boolean(comp.videos.youtube?.videoId);

  const [source, setSource] = useState<'bilibili' | 'youtube'>(() => getInitialVideoSource(comp));
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const effectiveSource: 'bilibili' | 'youtube' =
    source === 'bilibili' && !hasBili && hasYt
      ? 'youtube'
      : source === 'youtube' && !hasYt && hasBili
        ? 'bilibili'
        : source;

  const currentKey = `${moveId}:${comp.styleId}:${effectiveSource}`;
  const isIframeLoaded = loadedKey === currentKey;

  const activeBili = effectiveSource === 'bilibili' ? comp.videos.bilibili : undefined;
  const activeYt = effectiveSource === 'youtube' ? comp.videos.youtube : undefined;
  const hasActiveClip = Boolean(activeBili?.bvid || activeYt?.videoId);

  const biliSearchUrl = `https://search.bilibili.com/all?keyword=${encodeURIComponent(
    comp.videos.searchQueryBili,
  )}`;
  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    comp.videos.searchQueryYt,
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

  const activeClipTitle = activeBili?.title ?? activeYt?.title ?? '';
  const activeClipStatus = activeBili?.status ?? activeYt?.status;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121622] transition-colors hover:border-white/20">
      {/* Top family color bar */}
      <div className="h-1 w-full" style={{ backgroundColor: familyColor }} />

      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Card header */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-white/80"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: familyColor }}
              />
              {familyName}
            </span>
          </div>
          <h4 className="font-editorial text-lg font-medium leading-snug text-[#F4F1EA]">
            {comp.styleLabel}
          </h4>
          <div className="inline-block rounded-lg border border-amber-400/20 bg-amber-500/10 px-2.5 py-1.5 text-xs leading-relaxed text-amber-200/95">
            {comp.accentCue}
          </div>
        </div>

        {/* Mechanics & Musicality */}
        <div className="space-y-3 rounded-xl border border-white/[0.06] bg-[#171B25]/80 p-3.5 text-sm">
          <div>
            <div className="mb-1 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
              身体发力 · Body Mechanics
            </div>
            <p className="leading-relaxed text-[#E4DFD3]/90">{comp.bodyMechanics}</p>
          </div>
          <div className="border-t border-white/[0.06] pt-3">
            <div className="mb-1 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
              音乐性 · Musicality
            </div>
            <p className="leading-relaxed text-[#C9CDD6]">{comp.musicality}</p>
          </div>
        </div>

        {/* Video player section */}
        <div className="mt-auto space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-white/10 bg-[#0B0D13] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSource('bilibili')}
                disabled={!hasBili && hasYt}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  effectiveSource === 'bilibili'
                    ? 'bg-white/12 text-[#F4F1EA]'
                    : 'text-white/50 hover:text-white/80 disabled:cursor-not-allowed disabled:opacity-35'
                }`}
              >
                B站
              </button>
              <button
                type="button"
                onClick={() => setSource('youtube')}
                disabled={!hasYt && hasBili}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  effectiveSource === 'youtube'
                    ? 'bg-white/12 text-[#F4F1EA]'
                    : 'text-white/50 hover:text-white/80 disabled:cursor-not-allowed disabled:opacity-35'
                }`}
              >
                YouTube
              </button>
            </div>
            {activeClipStatus === 'candidate' && hasActiveClip && (
              <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-200/90">
                AI 初筛候选 · 欢迎校准时间戳
              </span>
            )}
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B0D13]">
            {hasActiveClip ? (
              isIframeLoaded ? (
                effectiveSource === 'bilibili' ? (
                  <iframe
                    src={biliEmbedUrl}
                    title={activeClipTitle || comp.styleLabel}
                    className="h-full w-full border-0"
                    referrerPolicy="no-referrer"
                    sandbox="allow-scripts allow-same-origin allow-presentation"
                    allowFullScreen
                    loading="lazy"
                  />
                ) : (
                  <iframe
                    src={ytEmbedUrl}
                    title={activeClipTitle || comp.styleLabel}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                  />
                )
              ) : (
                <button
                  type="button"
                  onClick={() => setLoadedKey(currentKey)}
                  className="group relative flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center transition-colors hover:bg-white/[0.03]"
                >
                  <div
                    className="pointer-events-none absolute inset-0 opacity-20"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${familyColor}55, transparent 65%)`,
                    }}
                  />
                  <span
                    className="relative flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#F4F1EA] shadow-lg backdrop-blur transition-transform group-hover:scale-105"
                  >
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  </span>
                  <div className="relative max-w-[92%] space-y-1">
                    <div className="line-clamp-2 text-xs font-medium leading-snug text-[#F4F1EA]">
                      {activeClipTitle}
                    </div>
                    <div className="text-[11px] text-white/50">
                      点击加载 {effectiveSource === 'bilibili' ? 'B站' : 'YouTube'} 播放器
                    </div>
                  </div>
                </button>
              )
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
                <Search className="h-6 w-6 text-white/35" />
                <p className="text-xs text-white/60">暂无直链视频片段，可直接检索参考演示</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <a
                    href={biliSearchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-[#F4F1EA] transition-colors hover:bg-white/10"
                  >
                    搜 B站 <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={ytSearchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-[#F4F1EA] transition-colors hover:bg-white/10"
                  >
                    搜 YouTube <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* External links row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/50">
            <div className="flex items-center gap-3">
              {hasBili ? (
                <a
                  href={biliDirectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#F4F1EA]"
                >
                  去 B站打开 <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <a
                  href={biliSearchUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#F4F1EA]"
                >
                  B站搜索 <Search className="h-3 w-3" />
                </a>
              )}
              {hasYt ? (
                <a
                  href={ytDirectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#F4F1EA]"
                >
                  去 YouTube 打开 <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <a
                  href={ytSearchUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#F4F1EA]"
                >
                  YouTube 搜索 <Search className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export const MoveLabView: React.FC<MoveLabViewProps> = ({
  data,
  activeMoveId,
  onSelectMove,
  onViewInAtlas,
  groovePlayer,
}) => {
  const [perspective, setPerspective] = useState<'beginner' | 'veteran'>('beginner');
  const [selectedPresetByMove, setSelectedPresetByMove] = useState<Record<string, GroovePresetId>>({});

  const activeMove: MoveDNA | undefined = useMemo(() => {
    if (!data.moves.length) return undefined;
    return data.moves.find((m) => m.id === activeMoveId) ?? data.moves[0];
  }, [data.moves, activeMoveId]);

  const familyMap = useMemo(() => {
    const map = new Map<string, { name: string; color: string }>();
    for (const f of data.families) map.set(f.id, { name: f.name, color: f.color });
    return map;
  }, [data.families]);

  const styleMap = useMemo(() => {
    const map = new Map(data.styles.map((s) => [s.id, s]));
    return map;
  }, [data.styles]);

  const sourceMap = useMemo(() => {
    const map = new Map(data.sources.map((s) => [s.id, s]));
    return map;
  }, [data.sources]);

  if (!activeMove) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16 text-center text-white/60">
        暂无动作对照数据。
      </div>
    );
  }

  const movePresets = (activeMove.groovePresets ?? []).filter(
    (id): id is GroovePresetId => Boolean(GROOVE_PRESETS[id]),
  );

  const selectedPresetId: GroovePresetId | undefined =
    selectedPresetByMove[activeMove.id] && movePresets.includes(selectedPresetByMove[activeMove.id])
      ? selectedPresetByMove[activeMove.id]
      : movePresets[0];

  const activePresetMeta = selectedPresetId ? GROOVE_PRESETS[selectedPresetId] : undefined;
  const isThisPresetPlaying =
    Boolean(selectedPresetId) &&
    groovePlayer.isPlaying &&
    groovePlayer.activePreset === selectedPresetId;

  const displayBpm =
    activePresetMeta && groovePlayer.activePreset === activePresetMeta.id
      ? groovePlayer.bpm
      : activePresetMeta?.defaultBpm ?? 100;

  const matchedSources = (activeMove.sourceIds ?? [])
    .map((id) => sourceMap.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const comparisonGridClass =
    activeMove.comparisons.length >= 3
      ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2';

  const catMeta = CATEGORY_META[activeMove.category];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Gallery Header */}
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-xs tracking-[0.2em] text-amber-300/80 uppercase">
          <Layers className="h-3.5 w-3.5" />
          Move DNA Lab · 同源动作对照台
        </div>
        <h1 className="font-editorial text-2xl font-medium tracking-tight text-[#F4F1EA] sm:text-3xl">
          同一个动作，在不同鼓点下长出不同身体
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-white/60">
          挑选一组动作基因，切换鼓点节拍器听重拍位置，并排对照不同舞种的发力逻辑、音乐性与教学片段。
        </p>
      </header>

      {/* Move Selector Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.moves.map((move) => {
          const isSelected = move.id === activeMove.id;
          const meta = CATEGORY_META[move.category];
          return (
            <button
              key={move.id}
              type="button"
              onClick={() => onSelectMove(move.id)}
              className={`group flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all ${
                isSelected
                  ? 'border-amber-400/45 bg-[#171B25] shadow-[0_0_24px_rgba(232,176,75,0.08)]'
                  : 'border-white/10 bg-[#121622]/80 hover:border-white/25 hover:bg-[#171B25]/70'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
                <span className="text-[11px] text-white/45">
                  {move.styleIds.length} 舞种
                </span>
              </div>
              <div className="font-editorial text-base font-medium leading-snug text-[#F4F1EA] group-hover:text-amber-100">
                {move.title}
              </div>
              <p className="line-clamp-2 text-xs leading-relaxed text-white/55">
                {move.tagline}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Move Stage */}
      <section className="space-y-6 rounded-3xl border border-white/10 bg-[#121622]/90 p-5 sm:p-8">
        {/* Title & CTA Row */}
        <div className="flex flex-col gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${catMeta.badgeClass}`}
              >
                {catMeta.label}
              </span>
              <span className="text-xs tracking-wide text-white/45">
                {activeMove.enTitle}
              </span>
            </div>
            <h2 className="font-editorial text-2xl font-medium text-[#F4F1EA] sm:text-3xl">
              {activeMove.title}
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-white/70">
              {activeMove.tagline}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onViewInAtlas(activeMove.styleIds)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-4 py-2.5 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-500/20"
          >
            <MapPin className="h-4 w-4" />
            在谱系图中高亮这些舞种
          </button>
        </div>

        {/* Beginner / Veteran Toggle Panel */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#171B25] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0D13] p-1">
              <button
                type="button"
                onClick={() => setPerspective('beginner')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  perspective === 'beginner'
                    ? 'bg-white/12 text-[#F4F1EA]'
                    : 'text-white/50 hover:text-white/80'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                初学者人话解读
              </button>
              <button
                type="button"
                onClick={() => setPerspective('veteran')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  perspective === 'veteran'
                    ? 'bg-amber-500/18 text-amber-200'
                    : 'text-white/50 hover:text-white/80'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                资深舞者解剖 / 音乐学解析
              </button>
            </div>
            <span className="text-xs text-white/40">
              {perspective === 'beginner' ? '先抓体感与重拍直觉' : '深入重心轴线、切分与谱系语义'}
            </span>
          </div>
          <p className="text-sm leading-7 text-[#EAE5DA]/90 sm:text-[15px]">
            {perspective === 'beginner' ? activeMove.beginnerSummary : activeMove.veteranInsight}
          </p>
        </div>

        {/* Interactive Groove Rhythm Strip */}
        {activePresetMeta && (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0B0D13]/90 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-[#F4F1EA]">
                <Radio className="h-4 w-4 text-amber-300" />
                互动鼓点对照 · Groove Sequencer
              </div>
              <div className="flex flex-wrap gap-2">
                {movePresets.map((presetId) => {
                  const p = GROOVE_PRESETS[presetId];
                  const active = presetId === activePresetMeta.id;
                  const playing = groovePlayer.isPlaying && groovePlayer.activePreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => {
                        setSelectedPresetByMove((prev) => ({
                          ...prev,
                          [activeMove.id]: presetId,
                        }));
                        if (groovePlayer.isPlaying && groovePlayer.activePreset !== presetId) {
                          groovePlayer.play(presetId, p.defaultBpm);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-white/30 bg-white/12 text-[#F4F1EA]'
                          : 'border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white/85'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${playing ? 'animate-pulse' : ''}`}
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Play / BPM / Accent Label */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => groovePlayer.toggle(activePresetMeta.id, displayBpm)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-[#0B0D13] shadow-lg transition-transform hover:scale-105 active:scale-95"
                  style={{ backgroundColor: activePresetMeta.color }}
                  aria-label={isThisPresetPlaying ? '暂停鼓点' : '播放鼓点'}
                >
                  {isThisPresetPlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#F4F1EA]">{activePresetMeta.name}</span>
                    <span className="text-xs text-white/45">{activePresetMeta.enName}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-white/60">
                    {activePresetMeta.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/20 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200">
                  <Volume2 className="h-3.5 w-3.5" />
                  {activePresetMeta.accentLabel}
                </span>
                <label className="flex items-center gap-2 text-xs text-white/65">
                  <span className="font-mono text-[#F4F1EA]">{displayBpm} BPM</span>
                  <input
                    type="range"
                    min={activePresetMeta.bpmRange[0]}
                    max={activePresetMeta.bpmRange[1]}
                    value={displayBpm}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (groovePlayer.activePreset !== activePresetMeta.id) {
                        groovePlayer.play(activePresetMeta.id, next);
                      } else {
                        groovePlayer.setBpm(next);
                      }
                    }}
                    className="h-1.5 w-24 cursor-pointer accent-amber-400"
                  />
                </label>
              </div>
            </div>

            {/* 16-Step Animated Beat Visualizer */}
            <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-16">
              {STEP_LABELS.map((label, idx) => {
                const isAccent = activePresetMeta.accentSteps.includes(idx);
                const isDownbeat = idx % 4 === 0;
                const isCurrent = isThisPresetPlaying && groovePlayer.currentStep === idx;

                return (
                  <div
                    key={idx}
                    className={`relative flex flex-col items-center justify-center rounded-lg border py-2.5 transition-all duration-75 ${
                      isCurrent
                        ? isAccent
                          ? 'scale-[1.04] border-amber-300 bg-amber-400/35 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                          : 'scale-[1.03] border-white/50 bg-white/20 shadow-[0_0_12px_rgba(255,255,255,0.25)]'
                        : isAccent
                          ? 'border-amber-400/35 bg-amber-500/12'
                          : isDownbeat
                            ? 'border-white/15 bg-white/[0.06]'
                            : 'border-white/[0.06] bg-white/[0.02]'
                    }`}
                  >
                    <span
                      className={`mb-1 h-1.5 w-1.5 rounded-full ${
                        isCurrent
                          ? 'bg-[#F4F1EA]'
                          : isAccent
                            ? 'bg-amber-400'
                            : 'bg-white/20'
                      }`}
                    />
                    <span
                      className={`font-mono text-[11px] ${
                        isCurrent
                          ? 'font-bold text-[#F4F1EA]'
                          : isDownbeat
                            ? 'font-semibold text-white/85'
                            : isAccent
                              ? 'text-amber-200/90'
                              : 'text-white/35'
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Side-by-Side Comparison Cards */}
        <div className="space-y-3">
          <h3 className="font-editorial text-xl font-medium text-[#F4F1EA]">
            多舞种并排对照（{activeMove.comparisons.length}）
          </h3>
          <div className={`grid gap-5 ${comparisonGridClass}`}>
            {activeMove.comparisons.map((comp) => {
              const styleNode = styleMap.get(comp.styleId);
              const family = styleNode ? familyMap.get(styleNode.family) : undefined;
              return (
                <ComparisonVideoCard
                  key={`${activeMove.id}-${comp.styleId}`}
                  moveId={activeMove.id}
                  comp={comp}
                  familyColor={family?.color ?? '#E8B04B'}
                  familyName={family?.name ?? '舞种对照'}
                />
              );
            })}
          </div>
        </div>

        {/* References Footer */}
        {matchedSources.length > 0 && (
          <footer className="border-t border-white/10 pt-5">
            <div className="mb-2.5 text-xs font-semibold tracking-wider text-white/45 uppercase">
              参考资料 · Sources
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {matchedSources.map((src) => (
                <div
                  key={src.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#171B25]/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-[#EAE5DA]">{src.title}</div>
                    <div className="text-white/50">
                      {src.author} · {src.year}
                    </div>
                  </div>
                  {src.url && (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-amber-300/80 hover:text-amber-200"
                      aria-label={`打开 ${src.title}`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </footer>
        )}
      </section>
    </div>
  );
};
