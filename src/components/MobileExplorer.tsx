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
    <div className="mx-auto w-full max-w-xl space-y-6 px-4 pb-20 pt-4">
      {/* Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-br from-[#171B25] via-[#121622] to-[#0B0D13] p-5 shadow-xl">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-25 blur-2xl"
          style={{ backgroundColor: '#E8B04B' }}
        />
        <div className="relative space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
            Dance Atlas · 数字舞蹈博物馆
          </div>
          <div className="space-y-1.5">
            <h1 className="font-editorial text-2xl font-medium leading-tight text-[#F4F1EA]">
              街头、俱乐部与拉丁舞蹈谱系
            </h1>
            <p className="text-xs leading-relaxed text-white/65">
              {data.styles.length} 舞种 · {data.edges.length} 脉络 · {data.moves.length} 动作对照
            </p>
          </div>

          {/* Primary CTAs */}
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenTrails}
              className="flex items-center justify-between rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-[#0B0D13] transition-colors active:bg-amber-300"
            >
              <span className="inline-flex items-center gap-2">
                <Compass className="h-4 w-4" />
                开始 5 分钟导览
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => data.moves[0] && onOpenMove(data.moves[0].id)}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-medium text-[#F4F1EA] active:bg-white/12"
              >
                <Layers className="h-3.5 w-3.5 text-cyan-300" />
                打开动作对照台
              </button>
              <button
                type="button"
                onClick={() => onOpenAtlasFull()}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-medium text-[#F4F1EA] active:bg-white/12"
              >
                <MapIcon className="h-3.5 w-3.5 text-amber-300" />
                查看完整谱系大图
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Passport Teaser */}
      <button
        type="button"
        onClick={onOpenPassport}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121622] px-4 py-3.5 text-left transition-colors active:bg-[#171B25]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/12 text-amber-300">
            <Stamp className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-medium text-[#F4F1EA]">我的时空舞池护照</div>
            <div className="text-[11px] text-white/50">
              已集 {collectedStampCodes.length}/{data.trails.length} 枚印章 · 可导出 3:4 海报
            </div>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-white/40" />
      </button>

      {/* Featured Move Lab Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-lg font-medium text-[#F4F1EA]">
            精选动作对照 · Move Lab
          </h2>
          <span className="text-[11px] text-white/45">左右滑动</span>
        </div>
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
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
                    {move.styleIds.length} 种舞并排对照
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
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#EAE5DA]"
                    >
                      {isPlaying ? (
                        <Pause className="h-3 w-3 fill-current text-amber-300" />
                      ) : (
                        <Play className="h-3 w-3 fill-current text-amber-300" />
                      )}
                      {presetMeta.name}
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenMove(move.id)}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-300"
                  >
                    去对照 <ChevronRight className="h-3.5 w-3.5" />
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
            舞种索引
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
            placeholder="搜索舞种、年代或关键词（如 Salsa / House）"
            className="w-full rounded-xl border border-white/10 bg-[#121622] py-2.5 pl-10 pr-9 text-sm text-[#F4F1EA] placeholder:text-white/35 focus:border-amber-400/45 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45"
              aria-label="清空搜索"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Family filter chips */}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <button
            type="button"
            onClick={() => setSelectedFamily('all')}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${
              selectedFamily === 'all'
                ? 'border-amber-400/45 bg-amber-500/15 font-medium text-amber-100'
                : 'border-white/10 bg-[#121622] text-white/60'
            }`}
          >
            全部
          </button>
          {data.families.map((fam) => {
            const active = selectedFamily === fam.id;
            return (
              <button
                key={fam.id}
                type="button"
                onClick={() => setSelectedFamily(fam.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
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
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121622]/90 p-3.5 text-left transition-colors active:bg-[#171B25]"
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
              没有找到匹配的舞种，换个关键词试试
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
