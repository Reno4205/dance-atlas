import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Compass,
  Layers,
  Map as MapIcon,
  Pause,
  Play,
  Search,
  Stamp,
  X,
} from 'lucide-react';
import type { AtlasData } from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';
import { useLanguage } from '../i18n/LanguageContext';

export interface MobileExplorerProps {
  data: AtlasData;
  collectedStampCodes: string[];
  onOpenAtlasFull: (styleIds?: string[]) => void;
  onOpenMove: (moveId: string) => void;
  onOpenTrails: () => void;
  onOpenPassport: () => void;
  onSelectStyle: (styleId: string) => void;
  groovePlayer: GroovePlayerState;
}

export const MobileExplorer: React.FC<MobileExplorerProps> = ({
  data,
  collectedStampCodes,
  onOpenAtlasFull,
  onOpenMove,
  onOpenTrails,
  onOpenPassport,
  onSelectStyle,
  groovePlayer,
}) => {
  const { isEn, t } = useLanguage();
  const [selectedFamily, setSelectedFamily] = useState<string>('all');
  const [query, setQuery] = useState('');

  const familyMap = useMemo(
    () => new Map(data.families.map((f) => [f.id, f])),
    [data.families],
  );

  const filteredStyles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.styles.filter((st) => {
      if (selectedFamily !== 'all' && st.family !== selectedFamily) return false;
      if (!q) return true;
      return (
        st.title.toLowerCase().includes(q) ||
        st.subtitle.toLowerCase().includes(q) ||
        st.summary.toLowerCase().includes(q) ||
        st.yearLabel.toLowerCase().includes(q)
      );
    });
  }, [data.styles, selectedFamily, query]);

  return (
    <div className="mx-auto w-full max-w-xl space-y-6 overflow-x-hidden px-3 pb-24 pt-4">
      {/* Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-br from-[#171B25] via-[#121622] to-[#0B0D13] p-5 shadow-xl">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-25 blur-2xl"
          style={{ backgroundColor: '#E8B04B' }}
        />
        <div className="relative space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
            {t('mobile.heroKicker')}
          </div>
          <div className="space-y-1.5">
            <h1 className="font-editorial text-2xl font-medium leading-tight text-[#F4F1EA]">
              {t('mobile.heroTitle')}
            </h1>
            <p className="text-xs leading-relaxed text-white/65">
              {t('mobile.heroSub', {
                styles: data.styles.length,
                edges: data.edges.length,
                moves: data.moves.length,
              })}
            </p>
          </div>

          {/* Primary CTAs */}
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenTrails}
              className="flex min-h-[44px] items-center justify-between rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-[#0B0D13] transition-colors active:bg-amber-300"
            >
              <span className="inline-flex items-center gap-2">
                <Compass className="h-4 w-4" />
                {t('mobile.ctaTour')}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => data.moves[0] && onOpenMove(data.moves[0].id)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-medium text-[#F4F1EA] active:bg-white/12"
              >
                <Layers className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <span className="truncate">{t('mobile.ctaMoveLab')}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAtlasFull()}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-medium text-[#F4F1EA] active:bg-white/12"
              >
                <MapIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="truncate">{t('mobile.ctaFullAtlas')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Passport Teaser */}
      <button
        type="button"
        onClick={onOpenPassport}
        className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121622] px-4 py-3.5 text-left transition-colors active:bg-[#171B25]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/12 text-amber-300">
            <Stamp className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-medium text-[#F4F1EA]">{t('mobile.passportTitle')}</div>
            <div className="text-[11px] text-white/50">
              {t('mobile.passportTeaser', {
                done: collectedStampCodes.length,
                total: data.trails.length,
              })}
            </div>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/40" />
      </button>

      {/* Featured Move Lab Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-lg font-medium text-[#F4F1EA]">
            {t('mobile.featuredMoves')}
          </h2>
          <span className="text-[11px] text-white/45">{t('mobile.swipeHint')}</span>
        </div>
        <div className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-2">
          {data.moves.map((move) => {
            const firstPreset = move.groovePresets?.[0];
            const presetMeta = firstPreset ? GROOVE_PRESETS[firstPreset] : undefined;
            const isPlaying =
              Boolean(presetMeta) &&
              groovePlayer.isPlaying &&
              groovePlayer.activePreset === presetMeta?.id;

            return (
              <div
                key={move.id}
                className="flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#121622] p-4"
              >
                <button
                  type="button"
                  onClick={() => onOpenMove(move.id)}
                  className="space-y-1.5 text-left"
                >
                  <div className="text-[11px] text-amber-300/80">
                    {t('mobile.compareCount', { count: move.styleIds.length })}
                  </div>
                  <div className="font-editorial text-base font-medium leading-snug text-[#F4F1EA]">
                    {move.title}
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-white/55">
                    {move.tagline}
                  </p>
                </button>

                <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5">
                  {presetMeta ? (
                    <button
                      type="button"
                      onClick={() => groovePlayer.toggle(presetMeta.id, presetMeta.defaultBpm)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#EAE5DA]"
                    >
                      {isPlaying ? (
                        <Pause className="h-3 w-3 fill-current text-amber-300" />
                      ) : (
                        <Play className="h-3 w-3 fill-current text-amber-300" />
                      )}
                      <span className="max-w-[140px] truncate">
                        {isEn ? presetMeta.enName : presetMeta.name}
                      </span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenMove(move.id)}
                    className="inline-flex min-h-[32px] items-center gap-0.5 text-xs font-medium text-amber-300"
                  >
                    {t('mobile.goCompare')} <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Searchable Style Index */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-lg font-medium text-[#F4F1EA]">
            {t('mobile.styleIndex')}
          </h2>
          <span className="text-[11px] text-white/45">
            {filteredStyles.length} / {data.styles.length}
          </span>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('mobile.searchStylesPlaceholder')}
            className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#121622] py-2.5 pl-10 pr-9 text-sm text-[#F4F1EA] placeholder:text-white/35 focus:border-amber-400/45 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45"
              aria-label={t('mobile.clearSearch')}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Family filter chips */}
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
          <button
            type="button"
            onClick={() => setSelectedFamily('all')}
            className={`min-h-[34px] shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${
              selectedFamily === 'all'
                ? 'border-amber-400/45 bg-amber-500/15 font-medium text-amber-100'
                : 'border-white/10 bg-[#121622] text-white/60'
            }`}
          >
            {t('mobile.allFamilies')}
          </button>
          {data.families.map((fam) => {
            const active = selectedFamily === fam.id;
            return (
              <button
                key={fam.id}
                type="button"
                onClick={() => setSelectedFamily(fam.id)}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
                  active
                    ? 'border-white/30 bg-white/12 font-medium text-[#F4F1EA]'
                    : 'border-white/10 bg-[#121622] text-white/60'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: fam.color }}
                />
                {fam.name}
              </button>
            );
          })}
        </div>

        {/* Style list */}
        <div className="space-y-2">
          {filteredStyles.map((st) => {
            const fam = familyMap.get(st.family);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStyle(st.id)}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121622]/90 p-3.5 text-left transition-colors active:bg-[#171B25]"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: fam?.color ?? '#E8B04B' }}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-editorial text-base font-medium text-[#F4F1EA]">
                        {st.title}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-white/45">
                        {st.yearLabel}
                      </span>
                    </div>
                    <p className="truncate text-xs text-white/55">{st.subtitle}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-white/35" />
              </button>
            );
          })}
          {filteredStyles.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/12 py-8 text-center text-xs text-white/45">
              {t('mobile.noMatches')}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
