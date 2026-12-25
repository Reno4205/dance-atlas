import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Info,
  Layers,
  MapPin,
  Pause,
  Play,
  Radio,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { AtlasData, EvidenceLevel, MoveCategory, MoveComparison, MoveDNA } from '../types/atlas';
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

interface ComparisonCardProps {
  moveId: string;
  comp: MoveComparison;
  familyColor: string;
  familyName: string;
}

function ComparisonVideoCard({ moveId, comp, familyColor, familyName }: ComparisonCardProps) {
  const { t } = useLanguage();

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121622] transition-colors hover:border-white/20">
      {/* Top family color bar */}
      <div className="h-1 w-full" style={{ backgroundColor: familyColor }} />

      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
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
              {t('moves.bodyMechanicsLabel')}
            </div>
            <p className="leading-relaxed text-[#E4DFD3]/90">{comp.bodyMechanics}</p>
          </div>
          <div className="border-t border-white/[0.06] pt-3">
            <div className="mb-1 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
              {t('moves.musicalityLabel')}
            </div>
            <p className="leading-relaxed text-[#C9CDD6]">{comp.musicality}</p>
          </div>
        </div>

        {/* Shared Video Player */}
        <VideoEmbed
          embedKey={`${moveId}:${comp.styleId}`}
          videos={comp.videos}
          accentColor={familyColor}
          variant="card"
        />
      </div>
    </article>
  );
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
            className={`relative flex min-h-[42px] flex-col items-center justify-center rounded-lg border py-2 transition-all duration-75 ${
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
        {t('moves.empty')}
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
  const activeEvidenceMeta = EVIDENCE_STYLE[activeMove.evidenceLevel] ?? EVIDENCE_STYLE.documented;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 overflow-x-hidden px-3 py-4 pb-8 md:space-y-8 md:px-6 md:py-8 lg:px-8">
      {/* Gallery Header */}
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-xs tracking-[0.2em] text-amber-300/80 uppercase">
          <Layers className="h-3.5 w-3.5" />
          {t('moves.headerKicker')}
        </div>
        <h1 className="font-editorial text-2xl font-medium tracking-tight text-[#F4F1EA] sm:text-3xl">
          {t('moves.headerTitle')}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-white/60">
          {t('moves.headerSub')}
        </p>
      </header>

      {/* Move Selector Strip */}
      <div className="-mx-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 md:mx-0 md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-3">
        {data.moves.map((move) => {
          const isSelected = move.id === activeMove.id;
          const meta = CATEGORY_META[move.category];
          return (
            <button
              key={move.id}
              type="button"
              onClick={() => {
                if (
                  move.id !== activeMove.id &&
                  groovePlayer.isPlaying &&
                  !(move.groovePresets ?? []).includes(groovePlayer.activePreset as GroovePresetId)
                ) {
                  groovePlayer.stop();
                }
                onSelectMove(move.id);
              }}
              className={`group flex w-[78vw] max-w-[290px] shrink-0 snap-start flex-col items-start gap-2 rounded-2xl border p-3.5 text-left transition-all md:w-auto md:max-w-none md:shrink md:p-4 ${
                isSelected
                  ? 'border-amber-400/45 bg-[#171B25] shadow-[0_0_24px_rgba(232,176,75,0.08)]'
                  : 'border-white/10 bg-[#121622]/80 hover:border-white/25 hover:bg-[#171B25]/70'
              }`}
            >
              <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                  >
                    {t(meta.labelKey)}
                  </span>
                  {(() => {
                    const ev = EVIDENCE_STYLE[move.evidenceLevel] ?? EVIDENCE_STYLE.documented;
                    return (
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${ev.badgeClass}`}
                      >
                        {t(ev.labelKey)}
                      </span>
                    );
                  })()}
                </div>
                <span className="text-[11px] text-white/45">
                  {t('moves.stylesCount', { count: move.styleIds.length })}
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
      <section className="space-y-5 rounded-2xl border border-white/10 bg-[#121622]/90 p-4 sm:space-y-6 sm:rounded-3xl sm:p-8">
        {/* Title & CTA Row */}
        <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${catMeta.badgeClass}`}
              >
                {t(catMeta.labelKey)}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${activeEvidenceMeta.badgeClass}`}
              >
                {t(activeEvidenceMeta.labelKey)}
              </span>
              {!isEn && (
                <span className="text-xs tracking-wide text-white/45">
                  {activeMove.enTitle}
                </span>
              )}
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
            className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-4 py-2.5 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-500/20 sm:w-auto"
          >
            <MapPin className="h-4 w-4" />
            {t('moves.highlightOnGlobe')}
          </button>
        </div>

        {/* Evidence Boundary Note */}
        {activeMove.evidenceNote && (
          <div
            className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs leading-relaxed sm:px-4 ${activeEvidenceMeta.calloutClass}`}
          >
            <Info className={`mt-0.5 h-4 w-4 shrink-0 ${activeEvidenceMeta.iconClass}`} />
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold tracking-wider uppercase opacity-90">
                {t('evidence.noteLabel')}
              </div>
              <p className="text-[12.5px] leading-relaxed opacity-90">
                {activeMove.evidenceNote}
              </p>
            </div>
          </div>
        )}

        {/* Beginner / Veteran Toggle Panel */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#171B25] p-3.5 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B0D13] p-1 sm:inline-flex sm:w-auto">
              <button
                type="button"
                onClick={() => setPerspective('beginner')}
                className={`inline-flex min-h-[40px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:flex-none sm:px-3 sm:text-sm ${
                  perspective === 'beginner'
                    ? 'bg-white/12 text-[#F4F1EA]'
                    : 'text-white/50 hover:text-white/80'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t('moves.beginnerTab')}</span>
              </button>
              <button
                type="button"
                onClick={() => setPerspective('veteran')}
                className={`inline-flex min-h-[40px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:flex-none sm:px-3 sm:text-sm ${
                  perspective === 'veteran'
                    ? 'bg-amber-500/18 text-amber-200'
                    : 'text-white/50 hover:text-white/80'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t('moves.veteranTab')}</span>
              </button>
            </div>
            <span className="text-xs text-white/40">
              {perspective === 'beginner' ? t('moves.beginnerHint') : t('moves.veteranHint')}
            </span>
          </div>
          <p className="text-sm leading-7 text-[#EAE5DA]/90 sm:text-[15px]">
            {perspective === 'beginner' ? activeMove.beginnerSummary : activeMove.veteranInsight}
          </p>
        </div>

        {/* Interactive Groove Rhythm Strip */}
        {activePresetMeta && (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0B0D13]/90 p-3.5 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-[#F4F1EA]">
                <Radio className="h-4 w-4 text-amber-300" />
                {t('moves.grooveStripTitle')}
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
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-white/30 bg-white/12 text-[#F4F1EA]'
                          : 'border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white/85'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${playing ? 'animate-pulse' : ''}`}
                        style={{ backgroundColor: p.color }}
                      />
                      {isEn ? p.enName : p.name}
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
                  aria-label={isThisPresetPlaying ? t('moves.pauseBeat') : t('moves.playBeat')}
                >
                  {isThisPresetPlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#F4F1EA]">
                      {isEn ? activePresetMeta.enName : activePresetMeta.name}
                    </span>
                    {!isEn && (
                      <span className="text-xs text-white/45">{activePresetMeta.enName}</span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-white/60">
                    {isEn ? activePresetMeta.enDescription : activePresetMeta.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/20 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200">
                  <Volume2 className="h-3.5 w-3.5" />
                  {isEn ? activePresetMeta.enAccentLabel : activePresetMeta.accentLabel}
                </span>
                <label className="flex items-center gap-2 text-xs text-white/65">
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

            {/* 16-Step Animated Beat Visualizer (isolated subscription, 2x8 on mobile, 1x16 on sm+) */}
            <GrooveStepGrid
              activePresetMeta={activePresetMeta}
              isThisPresetPlaying={isThisPresetPlaying}
            />
          </div>
        )}

        {/* Side-by-Side Comparison Cards */}
        <div className="space-y-3">
          <h3 className="font-editorial text-xl font-medium text-[#F4F1EA]">
            {t('moves.comparisonsTitle', { count: activeMove.comparisons.length })}
          </h3>
          <div className={`grid gap-4 sm:gap-5 ${comparisonGridClass}`}>
            {activeMove.comparisons.map((comp) => {
              const styleNode = styleMap.get(comp.styleId);
              const family = styleNode ? familyMap.get(styleNode.family) : undefined;
              return (
                <ComparisonVideoCard
                  key={`${activeMove.id}-${comp.styleId}`}
                  moveId={activeMove.id}
                  comp={comp}
                  familyColor={family?.color ?? '#E8B04B'}
                  familyName={family?.name ?? t('moves.fallbackFamily')}
                />
              );
            })}
          </div>
        </div>

        {/* References Footer */}
        {matchedSources.length > 0 && (
          <footer className="border-t border-white/10 pt-5">
            <div className="mb-2.5 text-xs font-semibold tracking-wider text-white/45 uppercase">
              {t('moves.sourcesTitle')}
            </div>
            <SourceList sources={matchedSources} variant="card" />
          </footer>
        )}
      </section>
    </div>
  );
};
