import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Compass,
  Layers,
  MapPin,
  Pause,
  Play,
  Stamp,
  XCircle,
} from 'lucide-react';
import type { AtlasData, Trail, TrailAudience } from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';

export interface TrailGuideViewProps {
  data: AtlasData;
  collectedStampCodes: string[];
  onCollectStamp: (stampCode: string) => void;
  onViewInAtlas: (styleIds: string[]) => void;
  onOpenMove: (moveId: string) => void;
  onOpenPassport: () => void;
  groovePlayer: GroovePlayerState;
}

const AUDIENCE_META: Record<TrailAudience, { label: string; className: string }> = {
  beginner: {
    label: '初学者入门',
    className: 'border-emerald-400/25 bg-emerald-500/12 text-emerald-300',
  },
  crossover: {
    label: '跨界顿悟',
    className: 'border-amber-400/25 bg-amber-500/12 text-amber-300',
  },
  veteran: {
    label: '资深进阶',
    className: 'border-violet-400/25 bg-violet-500/12 text-violet-300',
  },
};

export const TrailGuideView: React.FC<TrailGuideViewProps> = ({
  data,
  collectedStampCodes,
  onCollectStamp,
  onViewInAtlas,
  onOpenMove,
  onOpenPassport,
  groovePlayer,
}) => {
  const [activeTrailId, setActiveTrailId] = useState<string>(() => data.trails[0]?.id ?? '');
  const [stopIndexByTrail, setStopIndexByTrail] = useState<Record<string, number>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [justStampedCode, setJustStampedCode] = useState<string | null>(null);

  const styleMap = useMemo(
    () => new Map(data.styles.map((s) => [s.id, s])),
    [data.styles],
  );
  const familyMap = useMemo(
    () => new Map(data.families.map((f) => [f.id, f])),
    [data.families],
  );

  const activeTrail: Trail | undefined =
    data.trails.find((t) => t.id === activeTrailId) ?? data.trails[0];

  if (!activeTrail) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16 text-center text-white/60">
        暂无导览路线数据。
      </div>
    );
  }

  const currentStopIdx = Math.min(
    stopIndexByTrail[activeTrail.id] ?? 0,
    Math.max(0, activeTrail.stops.length - 1),
  );
  const currentStop = activeTrail.stops[currentStopIdx];
  const isLastStop = currentStopIdx === activeTrail.stops.length - 1;
  const isCollected = collectedStampCodes.includes(activeTrail.stampCode);
  const progressPct =
    activeTrail.stops.length > 0
      ? Math.round(((currentStopIdx + 1) / activeTrail.stops.length) * 100)
      : 0;

  const setStopIndex = (idx: number) => {
    setStopIndexByTrail((prev) => ({
      ...prev,
      [activeTrail.id]: Math.max(0, Math.min(activeTrail.stops.length - 1, idx)),
    }));
  };

  const challengeKey = `${activeTrail.id}:${currentStopIdx}`;
  const chosenOption = selectedAnswers[challengeKey];
  const hasAnswered = chosenOption !== undefined;
  const isAnswerCorrect =
    hasAnswered &&
    currentStop.miniChallenge &&
    chosenOption === currentStop.miniChallenge.correctIndex;

  const stopPresetMeta = currentStop.groovePreset
    ? GROOVE_PRESETS[currentStop.groovePreset]
    : undefined;
  const isStopPresetPlaying =
    Boolean(stopPresetMeta) &&
    groovePlayer.isPlaying &&
    groovePlayer.activePreset === stopPresetMeta?.id;

  const handleCompleteTrail = () => {
    onCollectStamp(activeTrail.stampCode);
    setJustStampedCode(activeTrail.stampCode);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs tracking-[0.2em] text-amber-300/80 uppercase">
            <Compass className="h-3.5 w-3.5" />
            Museum Trails · 策展导览路线
          </div>
          <h1 className="font-editorial text-2xl font-medium text-[#F4F1EA] sm:text-3xl">
            跟着策展人走完 5 分钟舞池穿越
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-white/60">
            完成每条路线的小挑战并盖章收集，集齐后可在「舞池护照」中导出 3:4 纪念海报。
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPassport}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#121622] px-4 py-2.5 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-amber-400/40 hover:bg-[#171B25]"
        >
          <Stamp className="h-4 w-4 text-amber-300" />
          舞池护照 ({collectedStampCodes.length}/{data.trails.length})
        </button>
      </header>

      {/* Trail Chooser Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.trails.map((trail) => {
          const isSelected = trail.id === activeTrail.id;
          const completed = collectedStampCodes.includes(trail.stampCode);
          const aud = AUDIENCE_META[trail.audience];
          return (
            <button
              key={trail.id}
              type="button"
              onClick={() => {
                setActiveTrailId(trail.id);
                setJustStampedCode(null);
              }}
              className={`group flex flex-col gap-3 rounded-2xl border p-5 text-left transition-all ${
                isSelected
                  ? 'border-amber-400/45 bg-[#171B25] shadow-[0_0_24px_rgba(232,176,75,0.08)]'
                  : 'border-white/10 bg-[#121622]/85 hover:border-white/25 hover:bg-[#171B25]/75'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${aud.className}`}>
                    {aud.label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-white/50">
                    <Clock className="h-3 w-3" />
                    约 {trail.durationMin} 分钟 · {trail.stops.length} 站
                  </span>
                </div>
                {completed && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    已盖章
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <h2 className="font-editorial text-xl font-medium text-[#F4F1EA]">
                  {trail.title}
                </h2>
                <p className="line-clamp-2 text-xs leading-relaxed text-white/60">
                  {trail.intro}
                </p>
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px]">
                <span className="text-white/45">印章预览</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-amber-200/90">
                  <Award className="h-3.5 w-3.5" />
                  {trail.stampCode} · {trail.stampTitle}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Trail Runner */}
      <section className="space-y-6 rounded-3xl border border-white/10 bg-[#121622]/95 p-5 sm:p-8">
        {/* Progress bar & clickable breadcrumbs */}
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-white/55">
            <span>
              第 {currentStopIdx + 1} / {activeTrail.stops.length} 站
            </span>
            <span className="font-mono">{progressPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {activeTrail.stops.map((stop, idx) => {
              const active = idx === currentStopIdx;
              const answeredKey = `${activeTrail.id}:${idx}`;
              const done = selectedAnswers[answeredKey] !== undefined || idx < currentStopIdx;
              return (
                <button
                  key={stop.title}
                  type="button"
                  onClick={() => setStopIndex(idx)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    active
                      ? 'border-amber-400/50 bg-amber-500/15 font-medium text-amber-100'
                      : done
                        ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200/90 hover:border-emerald-400/40'
                        : 'border-white/10 bg-white/[0.03] text-white/50 hover:border-white/25 hover:text-white/80'
                  }`}
                >
                  {idx + 1}. {stop.title.replace(/^第\s*\d+\s*站[：:]\s*/, '')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Narrative Museum Card */}
        <div className="space-y-5 rounded-2xl border border-white/10 bg-[#171B25] p-5 sm:p-7">
          <div className="space-y-3">
            <h3 className="font-editorial text-2xl font-medium leading-snug text-[#F4F1EA]">
              {currentStop.title}
            </h3>
            <p className="text-[15px] leading-8 text-[#EAE5DA]/90">
              {currentStop.narrative}
            </p>
          </div>

          {/* Focus style chips */}
          {currentStop.focusStyleIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-white/45">本站点相关舞种：</span>
              {currentStop.focusStyleIds.map((id) => {
                const st = styleMap.get(id);
                const fam = st ? familyMap.get(st.family) : undefined;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onViewInAtlas([id])}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0B0D13]/70 px-3 py-1 text-xs text-[#EAE5DA] transition-colors hover:border-amber-400/40 hover:text-amber-100"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: fam?.color ?? '#E8B04B' }}
                    />
                    {st?.title ?? id}
                  </button>
                );
              })}
            </div>
          )}

          {/* Action toolbar: audio + atlas + move lab */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-white/[0.08] pt-4">
            {stopPresetMeta && (
              <button
                type="button"
                onClick={() => groovePlayer.toggle(stopPresetMeta.id, stopPresetMeta.defaultBpm)}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-medium text-[#F4F1EA] transition-colors hover:bg-white/14"
              >
                {isStopPresetPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current text-amber-300" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current text-amber-300" />
                )}
                {isStopPresetPlaying ? '暂停鼓点' : `听一段鼓点 · ${stopPresetMeta.name}`}
              </button>
            )}
            <button
              type="button"
              onClick={() => onViewInAtlas(currentStop.focusStyleIds)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/12 px-3.5 py-2 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/20"
            >
              <MapPin className="h-3.5 w-3.5" />
              在谱系图中定位
            </button>
            {currentStop.focusMoveId && (
              <button
                type="button"
                onClick={() => onOpenMove(currentStop.focusMoveId!)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/12 px-3.5 py-2 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20"
              >
                <Layers className="h-3.5 w-3.5" />
                打开对应动作对照
              </button>
            )}
          </div>
        </div>

        {/* Mini Challenge Quiz */}
        {currentStop.miniChallenge && (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0B0D13]/85 p-5">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold tracking-wider text-amber-300/80 uppercase">
                小挑战 · Mini Challenge
              </div>
              <p className="text-sm font-medium leading-relaxed text-[#F4F1EA]">
                {currentStop.miniChallenge.question}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {currentStop.miniChallenge.options.map((opt, idx) => {
                const isPicked = chosenOption === idx;
                const isCorrectOpt = idx === currentStop.miniChallenge!.correctIndex;
                let stateClass =
                  'border-white/12 bg-[#121622] text-[#EAE5DA] hover:border-white/30 hover:bg-[#171B25]';

                if (hasAnswered) {
                  if (isCorrectOpt) {
                    stateClass =
                      'border-emerald-400/50 bg-emerald-500/15 text-emerald-100';
                  } else if (isPicked && !isCorrectOpt) {
                    stateClass =
                      'border-rose-400/50 bg-rose-500/15 text-rose-100';
                  } else {
                    stateClass = 'border-white/8 bg-[#121622]/50 text-white/45';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setSelectedAnswers((prev) => ({
                        ...prev,
                        [challengeKey]: idx,
                      }))
                    }
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${stateClass}`}
                  >
                    <span>{opt}</span>
                    {hasAnswered && isCorrectOpt && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    )}
                    {hasAnswered && isPicked && !isCorrectOpt && (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    )}
                  </button>
                );
              })}
            </div>
            {hasAnswered && (
              <div
                className={`rounded-xl border p-3.5 text-xs leading-relaxed sm:text-sm ${
                  isAnswerCorrect
                    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100/95'
                    : 'border-rose-400/30 bg-rose-500/10 text-rose-100/95'
                }`}
              >
                <span className="font-semibold">
                  {isAnswerCorrect ? '✓ 答对了：' : '✕ 再看一眼解析：'}
                </span>
                {currentStop.miniChallenge.explanation}
              </div>
            )}
          </div>
        )}

        {/* Celebratory Stamp Card */}
        {(justStampedCode === activeTrail.stampCode || (isLastStop && isCollected)) && (
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/15 via-[#171B25] to-emerald-500/10 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-amber-300/50 bg-amber-500/20 text-amber-200 shadow-[0_0_24px_rgba(245,158,11,0.25)]">
                <Award className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="font-mono text-xs tracking-wider text-amber-200/90">
                  STAMP COLLECTED · {activeTrail.stampCode}
                </div>
                <div className="font-editorial text-lg font-medium text-[#F4F1EA]">
                  恭喜获得「{activeTrail.stampTitle}」纪念章！
                </div>
                <p className="text-xs text-white/65">
                  已收入你的时空舞池护照，随时可以导出 3:4 小红书纪念海报。
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPassport}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-[#0B0D13] transition-colors hover:bg-amber-300"
            >
              <Stamp className="h-4 w-4" />
              查看并导出我的舞池护照
            </button>
          </div>
        )}

        {/* Footer Nav */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={() => setStopIndex(currentStopIdx - 1)}
            disabled={currentStopIdx === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-[#F4F1EA] transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowLeft className="h-4 w-4" />
            上一站
          </button>

          {!isLastStop ? (
            <button
              type="button"
              onClick={() => setStopIndex(currentStopIdx + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4F1EA] px-5 py-2.5 text-sm font-semibold text-[#0B0D13] transition-colors hover:bg-amber-100"
            >
              下一站
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCompleteTrail}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-[#0B0D13] transition-colors hover:bg-amber-300"
            >
              <Stamp className="h-4 w-4" />
              {isCollected ? '查看已盖印章' : '盖章完成本路线'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
