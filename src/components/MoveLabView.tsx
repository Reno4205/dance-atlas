import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Film,
  Info,
  MapPin,
  Pause,
  Play,
  Radio,
  Volume2,
} from 'lucide-react';
import type { AtlasData, EvidenceLevel, MoveCategory, MoveDNA } from '../types/atlas';
import {
  GROOVE_PRESETS,
  useGrooveStep,
  type GroovePlayerState,
  type GroovePresetId,
  type GroovePresetMeta,
} from '../audio/grooveEngine';
import { useLanguage } from '../i18n/LanguageContext';
import type { UiKey } from '../i18n/ui';
import { VideoEmbed } from './VideoEmbed';
import { SourceList } from './SourceList';

export interface MoveLabViewProps {
  data: AtlasData;
  activeMoveId: string | null;
  onSelectMove: (moveId: string) => void;
  onViewInAtlas: (styleIds: string[]) => void;
  groovePlayer: GroovePlayerState;
}

// Editorial reading order: highest visual/aha impact first
const EDITORIAL_MOVE_ORDER: string[] = [
  'cross-step-footwork',
  'two-rumbas-contrast',
  'rolls-orishas-popping',
  'two-boogaloos-1966',
  'snake-vs-side-wave',
  'four-grooves-accent',
];

const SHORT_JUMP_LABELS: Record<string, { zh: string; en: string }> = {
  'cross-step-footwork': { zh: 'Salsa Step 三种人生', en: 'Salsa Step ×3' },
  'two-rumbas-contrast': { zh: '两支不同的 Rumba', en: 'Two Rumbas' },
  'rolls-orishas-popping': { zh: '胸肩波浪', en: 'Torso Rolls' },
  'two-boogaloos-1966': { zh: '1966 双城 Boogaloo', en: 'Two Boogaloos' },
  'snake-vs-side-wave': { zh: '侧波浪对照', en: 'Lateral Waves' },
  'four-grooves-accent': { zh: '四种重拍哲学', en: 'Four Accents' },
};

const CATEGORY_META: Record<MoveCategory, { labelKey: UiKey; badgeClass: string }> = {
  footwork: {
    labelKey: 'moves.catFootwork',
    badgeClass: 'bg-amber-500/12 text-amber-300 border-amber-400/25',
  },
  'isolation-wave': {
    labelKey: 'moves.catIsolation',
    badgeClass: 'bg-cyan-500/12 text-cyan-300 border-cyan-400/25',
  },
  'groove-rhythm': {
    labelKey: 'moves.catGroove',
    badgeClass: 'bg-emerald-500/12 text-emerald-300 border-emerald-400/25',
  },
  'history-contrast': {
    labelKey: 'moves.catContrast',
    badgeClass: 'bg-rose-500/12 text-rose-300 border-rose-400/25',
  },
};

const EVIDENCE_STYLE: Record<
  EvidenceLevel,
  { labelKey: UiKey; badgeClass: string; calloutClass: string; iconClass: string }
> = {
  documented: {
    labelKey: 'evidence.documented',
    badgeClass: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200/90',
    calloutClass: 'border-emerald-400/25 bg-emerald-500/[0.07] text-emerald-100/90',
    iconClass: 'text-emerald-300',
  },
  scholarly_framework: {
    labelKey: 'evidence.scholarly_framework',
    badgeClass: 'border-indigo-400/30 bg-indigo-500/12 text-indigo-200',
    calloutClass: 'border-indigo-400/28 bg-indigo-500/[0.08] text-indigo-100/90',
    iconClass: 'text-indigo-300',
  },
  comparative_note: {
    labelKey: 'evidence.comparative_note',
    badgeClass: 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200',
    calloutClass: 'border-cyan-400/25 bg-cyan-500/[0.07] text-cyan-100/90',
    iconClass: 'text-cyan-300',
  },
};

const STEP_LABELS_4BEAT = [
  '1', 'e', '&', 'a',
  '2', 'e', '&', 'a',
  '3', 'e', '&', 'a',
  '4', 'e', '&', 'a',
];

const STEP_LABELS_8COUNT = [
  '1', '&', '2', '&',
  '3', '&', '4', '&',
  '5', '&', '6', '&',
  '7', '&', '8', '&',
];

function formatChapterTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Isolated step visualizer subscribed directly to the groove step store. */
const GrooveStepGrid: React.FC<{
  activePresetMeta: GroovePresetMeta;
  isThisPresetPlaying: boolean;
}> = ({ activePresetMeta, isThisPresetPlaying }) => {
  const currentStep = useGrooveStep();
  const labels =
    activePresetMeta.gridMode === '2bar-8count' ? STEP_LABELS_8COUNT : STEP_LABELS_4BEAT;
  const downbeatMod = activePresetMeta.gridMode === '2bar-8count' ? 2 : 4;
  return (
    <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-[repeat(16,minmax(0,1fr))]">
      {labels.map((label, idx) => {
        const isAccent = activePresetMeta.accentSteps.includes(idx);
        const isDownbeat = idx % downbeatMod === 0;
        const isCurrent = isThisPresetPlaying && currentStep === idx;

        return (
          <div
            key={idx}
            className={`relative flex min-h-[38px] flex-col items-center justify-center rounded-lg border py-1.5 transition-all duration-75 ${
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
                isCurrent ? 'bg-[#F4F1EA]' : isAccent ? 'bg-amber-400' : 'bg-white/20'
              }`}
            />
            <span
              className={`font-mono text-[10.5px] ${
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
  );
};

interface StorySectionProps {
  move: MoveDNA;
  index: number;
  total: number;
  familyMap: Map<string, { name: string; color: string }>;
  styleMap: Map<string, AtlasData['styles'][number]>;
  sourceMap: Map<string, AtlasData['sources'][number]>;
  onViewInAtlas: (styleIds: string[]) => void;
  groovePlayer: GroovePlayerState;
}

const MoveStorySection: React.FC<StorySectionProps> = ({
  move,
  index,
  total,
  familyMap,
  styleMap,
  sourceMap,
  onViewInAtlas,
  groovePlayer,
}) => {
  const { isEn, t } = useLanguage();
  const [activeCompIdx, setActiveCompIdx] = useState(0);
  const [mashupSeekSec, setMashupSeekSec] = useState<number | null>(null);
  const [showDeepDive, setShowDeepDive] = useState(false);
  const [showBeatGrid, setShowBeatGrid] = useState(move.id === 'four-grooves-accent');
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const movePresets = (move.groovePresets ?? []).filter(
    (id): id is GroovePresetId => Boolean(GROOVE_PRESETS[id]),
  );
  const [selectedPresetId, setSelectedPresetId] = useState<GroovePresetId | undefined>(
    () => movePresets[0],
  );

  const activePresetMeta = selectedPresetId ? GROOVE_PRESETS[selectedPresetId] : undefined;
  const grooveSourceId = `move:${move.id}:${selectedPresetId ?? ''}`;
  const isThisPresetPlaying =
    Boolean(selectedPresetId) &&
    groovePlayer.isPlaying &&
    groovePlayer.activePreset === selectedPresetId &&
    (groovePlayer.activeSourceId === null || groovePlayer.activeSourceId === grooveSourceId);

  const displayBpm =
    activePresetMeta && groovePlayer.activePreset === activePresetMeta.id
      ? groovePlayer.bpm
      : activePresetMeta?.defaultBpm ?? 100;

  const activeComp = move.comparisons[activeCompIdx] ?? move.comparisons[0];
  const activeCompStyle = activeComp ? styleMap.get(activeComp.styleId) : undefined;
  const activeCompFamily = activeCompStyle ? familyMap.get(activeCompStyle.family) : undefined;

  const catMeta = CATEGORY_META[move.category];
  const evidenceMeta = EVIDENCE_STYLE[move.evidenceLevel] ?? EVIDENCE_STYLE.documented;

  const matchedSources = (move.sourceIds ?? [])
    .map((id) => sourceMap.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const mashup = move.mashupVideo;
  const hasMashup = Boolean(
    mashup && (mashup.localSrc || mashup.bilibili?.bvid || mashup.youtube?.videoId),
  );

  const mashupVideoSet = useMemo(() => {
    if (!mashup || (!mashup.bilibili?.bvid && !mashup.youtube?.videoId)) return null;
    const seek = mashupSeekSec ?? undefined;
    return {
      bilibili: mashup.bilibili
        ? { ...mashup.bilibili, startSec: seek ?? mashup.bilibili.startSec }
        : undefined,
      youtube: mashup.youtube
        ? { ...mashup.youtube, startSec: seek ?? mashup.youtube.startSec }
        : undefined,
      searchQueryBili: move.title,
      searchQueryYt: move.enTitle,
    };
  }, [mashup, mashupSeekSec, move.title, move.enTitle]);

  const handleJumpChapter = (timeSec: number, styleId?: string) => {
    setMashupSeekSec(timeSec);
    if (localVideoRef.current) {
      localVideoRef.current.currentTime = timeSec;
      void localVideoRef.current.play().catch(() => {});
    }
    if (styleId) {
      const idx = move.comparisons.findIndex((c) => c.styleId === styleId);
      if (idx >= 0) setActiveCompIdx(idx);
    }
  };

  return (
    <article
      id={`move-story-${move.id}`}
      className="scroll-mt-16 space-y-5 rounded-3xl border border-white/10 bg-[#101420]/92 p-4 shadow-[0_18px_48px_rgba(0,0,0,0.42)] sm:p-7"
    >
      {/* 1. Compact Story Header */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold tracking-wider text-amber-300/85">
              {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${catMeta.badgeClass}`}
            >
              {t(catMeta.labelKey)}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${evidenceMeta.badgeClass}`}
            >
              {t(evidenceMeta.labelKey)}
            </span>
          </div>
          <h2 className="font-editorial text-xl font-medium leading-snug text-[#F4F1EA] sm:text-2xl">
            {move.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onViewInAtlas(move.styleIds)}
          className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-400/20 cursor-pointer"
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>{t('moves.highlightOnGlobe')}</span>
        </button>
      </div>

      {/* 2. VIDEO FIRST — Single Unified Stage at the Top */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#090C14] p-3 sm:p-4">
        {hasMashup && mashup ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200">
                <Film className="h-3.5 w-3.5" />
                <span>{t('moves.mashupBadge')}</span>
                {mashup.durationLabel && (
                  <span className="rounded-full bg-white/8 px-2 py-0.5 font-mono text-[10.5px] text-white/70">
                    {mashup.durationLabel}
                  </span>
                )}
              </span>
              {mashup.chapters && mashup.chapters.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {mashup.chapters.map((ch) => (
                    <button
                      key={`${ch.timeSec}-${ch.label}`}
                      type="button"
                      onClick={() => handleJumpChapter(ch.timeSec, ch.styleId)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] text-[#E6E9F2] transition hover:border-amber-300/45 hover:bg-amber-400/15 cursor-pointer"
                    >
                      <span className="font-mono text-amber-300">
                        {formatChapterTime(ch.timeSec)}
                      </span>
                      <span>{isEn && ch.enLabel ? ch.enLabel : ch.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {mashup.localSrc ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
                <video
                  ref={localVideoRef}
                  src={mashup.localSrc}
                  controls
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              mashupVideoSet && (
                <VideoEmbed
                  embedKey={`mashup:${move.id}:${mashupSeekSec ?? 0}`}
                  videos={mashupVideoSet}
                  accentColor="#E8B04B"
                  variant="card"
                />
              )
            )}
          </>
        ) : (
          activeComp && (
            <>
              {/* Clean Segment Switcher directly on top of ONE unified video stage */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-white/45">
                  {t('moves.clipSwitchLabel')}
                </span>
                {move.comparisons.map((comp, cIdx) => {
                  const st = styleMap.get(comp.styleId);
                  const fam = st ? familyMap.get(st.family) : undefined;
                  const isActive = cIdx === activeCompIdx;
                  return (
                    <button
                      key={comp.styleId}
                      type="button"
                      onClick={() => setActiveCompIdx(cIdx)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                        isActive
                          ? 'border-amber-300/60 bg-amber-400/18 text-[#FFF8E8] shadow-[0_0_16px_rgba(232,176,75,0.16)]'
                          : 'border-white/10 bg-white/[0.04] text-[#B8C0D0] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: fam?.color ?? '#E8B04B' }}
                      />
                      <span>{comp.styleLabel}</span>
                    </button>
                  );
                })}
              </div>

              <VideoEmbed
                embedKey={`${move.id}:${activeComp.styleId}`}
                videos={activeComp.videos}
                accentColor={activeCompFamily?.color ?? '#E8B04B'}
                variant="card"
              />
            </>
          )
        )}
      </div>

      {/* 3. CONCISE STORY TEXT RIGHT BELOW THE VIDEO */}
      <div className="space-y-3">
        <p className="text-[15px] font-medium leading-relaxed text-[#F7F3E9]">
          {move.tagline}
        </p>
        <p className="text-sm leading-7 text-[#C8D0DF]">{move.beginnerSummary}</p>
      </div>

      {/* 4. SCANNABLE COMPARISON BREAKDOWN (1 compact row per style, synced with active video) */}
      <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/10 bg-[#151A26]/75">
        {move.comparisons.map((comp, cIdx) => {
          const st = styleMap.get(comp.styleId);
          const fam = st ? familyMap.get(st.family) : undefined;
          const isSelected = !hasMashup && cIdx === activeCompIdx;
          return (
            <div
              key={comp.styleId}
              onClick={() => {
                if (!hasMashup) setActiveCompIdx(cIdx);
              }}
              className={`space-y-1.5 p-3.5 transition sm:px-4 sm:py-3.5 ${
                !hasMashup ? 'cursor-pointer' : ''
              } ${isSelected ? 'bg-amber-400/[0.07]' : 'hover:bg-white/[0.03]'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: fam?.color ?? '#E8B04B' }}
                  />
                  <span className="font-editorial text-[15px] font-medium text-[#F4F1EA]">
                    {comp.styleLabel}
                  </span>
                </div>
                <span className="rounded-md border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200/95">
                  {comp.accentCue}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#D8D3C8]/90 sm:text-[13px]">
                {comp.bodyMechanics}
              </p>
              <p className="text-xs leading-relaxed text-[#9BA4B8]">
                <span className="font-medium text-white/55">{t('moves.musicalityLabel')}：</span>
                {comp.musicality}
              </p>
            </div>
          );
        })}
      </div>

      {/* 5. INLINE GROOVE BAR (compact 1-line bar; beat grid toggleable) */}
      {activePresetMeta && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0B0E17]/85 p-3 sm:px-4 sm:py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  groovePlayer.toggle(activePresetMeta.id, displayBpm, grooveSourceId)
                }
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 text-[#0B0D13] shadow transition-transform hover:scale-105 cursor-pointer"
                style={{ backgroundColor: activePresetMeta.color }}
                aria-label={isThisPresetPlaying ? t('moves.pauseBeat') : t('moves.playBeat')}
              >
                {isThisPresetPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                )}
              </button>
              <Radio className="hidden h-3.5 w-3.5 text-amber-300 sm:block" />
              <div className="flex flex-wrap items-center gap-1.5">
                {movePresets.map((presetId) => {
                  const p = GROOVE_PRESETS[presetId];
                  const active = presetId === activePresetMeta.id;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => {
                        setSelectedPresetId(presetId);
                        if (groovePlayer.isPlaying) {
                          groovePlayer.play(presetId, p.defaultBpm, `move:${move.id}:${presetId}`);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                        active
                          ? 'border-white/30 bg-white/12 text-[#F4F1EA]'
                          : 'border-white/10 bg-white/[0.03] text-white/55 hover:text-white/90'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span>{isEn ? p.enName : p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] text-amber-200/90">
                {activePresetMeta.displayBpmMultiplier === 2
                  ? `${displayBpm * 2} BPM`
                  : `${displayBpm} BPM`}
              </span>
              <button
                type="button"
                onClick={() => setShowBeatGrid((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#C8D0DF] hover:text-white cursor-pointer"
              >
                <Volume2 className="h-3 w-3" />
                <span>{showBeatGrid ? t('moves.hideBeatGrid') : t('moves.showBeatGrid')}</span>
              </button>
            </div>
          </div>

          {showBeatGrid && (
            <div className="space-y-2.5 border-t border-white/[0.07] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/60">
                <span>
                  {isEn ? activePresetMeta.enAccentLabel : activePresetMeta.accentLabel}
                </span>
                <label className="flex items-center gap-2">
                  <span className="font-mono text-[#F4F1EA]">
                    {activePresetMeta.displayBpmMultiplier === 2
                      ? `${displayBpm * 2} BPM (${displayBpm}×2)`
                      : t('moves.bpmLabel', { bpm: displayBpm })}
                  </span>
                  <input
                    type="range"
                    min={activePresetMeta.bpmRange[0]}
                    max={activePresetMeta.bpmRange[1]}
                    value={displayBpm}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (groovePlayer.activePreset !== activePresetMeta.id) {
                        groovePlayer.play(activePresetMeta.id, next, grooveSourceId);
                      } else {
                        groovePlayer.setBpm(next);
                      }
                    }}
                    className="h-1.5 w-24 cursor-pointer accent-amber-400"
                  />
                </label>
              </div>
              <GrooveStepGrid
                activePresetMeta={activePresetMeta}
                isThisPresetPlaying={isThisPresetPlaying}
              />
            </div>
          )}
        </div>
      )}

      {/* 6. COLLAPSIBLE DEEP DIVE, EVIDENCE BOUNDARY & SOURCES */}
      <div className="border-t border-white/[0.08] pt-3">
        <button
          type="button"
          onClick={() => setShowDeepDive((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A8B2C6] transition hover:text-amber-200 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>{showDeepDive ? t('moves.collapseInsight') : t('moves.expandInsight')}</span>
          {showDeepDive ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {showDeepDive && (
          <div className="mt-3 space-y-3">
            <p className="text-sm leading-7 text-[#D7D2C6]">{move.veteranInsight}</p>
            {move.evidenceNote && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${evidenceMeta.calloutClass}`}
              >
                <Info className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${evidenceMeta.iconClass}`} />
                <p className="opacity-90">{move.evidenceNote}</p>
              </div>
            )}
            {matchedSources.length > 0 && (
              <div className="pt-1">
                <div className="mb-2 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
                  {t('moves.sourcesTitle')}
                </div>
                <SourceList sources={matchedSources} variant="card" />
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export const MoveLabView: React.FC<MoveLabViewProps> = ({
  data,
  activeMoveId,
  onSelectMove,
  onViewInAtlas,
  groovePlayer,
}) => {
  const { isEn, t } = useLanguage();

  const orderedMoves = useMemo(() => {
    const orderIdx = new Map(EDITORIAL_MOVE_ORDER.map((id, i) => [id, i]));
    return [...data.moves].sort((a, b) => {
      const ia = orderIdx.get(a.id) ?? 99;
      const ib = orderIdx.get(b.id) ?? 99;
      return ia - ib;
    });
  }, [data.moves]);

  const familyMap = useMemo(() => {
    const map = new Map<string, { name: string; color: string }>();
    for (const f of data.families) map.set(f.id, { name: f.name, color: f.color });
    return map;
  }, [data.families]);

  const styleMap = useMemo(() => new Map(data.styles.map((s) => [s.id, s])), [data.styles]);
  const sourceMap = useMemo(() => new Map(data.sources.map((s) => [s.id, s])), [data.sources]);

  // Smoothly scroll to a targeted move when jumping from Globe or URL hash
  useEffect(() => {
    if (!activeMoveId) return;
    if (orderedMoves[0]?.id === activeMoveId) return;
    const el = document.getElementById(`move-story-${activeMoveId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [activeMoveId, orderedMoves]);

  if (!orderedMoves.length) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 text-center text-white/60">
        {t('moves.empty')}
      </div>
    );
  }

  return (
    <div className="w-full pb-12">
      {/* Slim Sticky Story Jump Strip (no heavy 6-card wall) */}
      <div className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#080B13]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-1.5 overflow-x-auto px-3 py-2.5 sm:px-5">
          {orderedMoves.map((move, idx) => {
            const short = SHORT_JUMP_LABELS[move.id];
            const label = short ? (isEn ? short.en : short.zh) : move.title;
            const isActive = (activeMoveId ?? orderedMoves[0].id) === move.id;
            return (
              <button
                key={move.id}
                type="button"
                onClick={() => {
                  onSelectMove(move.id);
                  const el = document.getElementById(`move-story-${move.id}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'border-amber-300/50 bg-amber-400/18 text-amber-100'
                    : 'border-white/10 bg-white/[0.04] text-[#AEB6C8] hover:border-white/25 hover:text-white'
                }`}
              >
                <span className="font-mono text-[10px] opacity-65">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Single-Column Video-First Editorial Stream: One Story at a Time */}
      <div className="mx-auto max-w-3xl space-y-8 px-3 pt-5 sm:space-y-10 sm:px-5 sm:pt-7">
        {orderedMoves.map((move, idx) => (
          <MoveStorySection
            key={move.id}
            move={move}
            index={idx}
            total={orderedMoves.length}
            familyMap={familyMap}
            styleMap={styleMap}
            sourceMap={sourceMap}
            onViewInAtlas={onViewInAtlas}
            groovePlayer={groovePlayer}
          />
        ))}
      </div>
    </div>
  );
};
