import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  Music,
  Play,
  Square,
  X,
} from 'lucide-react';
import type {
  AtlasData,
  DanceSetting,
  Edge,
  EdgeKind,
  SoloOrPartner,
  SourceKind,
} from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';

export interface NodeDrawerProps {
  data: AtlasData;
  styleId: string | null;
  onClose: () => void;
  onSelectStyle: (styleId: string) => void;
  onOpenMove: (moveId: string) => void;
  groovePlayer: GroovePlayerState;
}

const SOLO_PARTNER_LABEL: Record<SoloOrPartner, string> = {
  solo: '单人即兴 / 独舞',
  partner: '双人搭档舞',
  both: '单人 & 双人皆宜',
  group: '群体 / 阵型',
};

const SETTING_LABEL: Record<DanceSetting, string> = {
  street: '街头',
  club: '夜店 / 俱乐部',
  social: '社交舞厅',
  stage: '剧场 / 舞台',
  'sacred-folk': '宗教 / 民俗',
  competition: '竞技 / 赛场',
  industry: '商业编舞工业',
};

const EDGE_KIND_META: Record<
  EdgeKind,
  { label: string; color: string; bg: string; border: string }
> = {
  lineage: {
    label: '直接师承',
    color: '#F4F1EA',
    bg: 'rgba(244, 241, 234, 0.08)',
    border: 'rgba(244, 241, 234, 0.22)',
  },
  influence: {
    label: '历史影响',
    color: '#9FB6E8',
    bg: 'rgba(159, 182, 232, 0.1)',
    border: 'rgba(159, 182, 232, 0.25)',
  },
  move_dna: {
    label: '动作基因',
    color: '#C7A6FF',
    bg: 'rgba(199, 166, 255, 0.12)',
    border: 'rgba(199, 166, 255, 0.3)',
  },
  venue_overlap: {
    label: '同场共振',
    color: '#5ED4B8',
    bg: 'rgba(94, 212, 184, 0.1)',
    border: 'rgba(94, 212, 184, 0.28)',
  },
  contrast: {
    label: '同名辨析',
    color: '#F59E56',
    bg: 'rgba(245, 158, 86, 0.12)',
    border: 'rgba(245, 158, 86, 0.32)',
  },
  terminology: {
    label: '术语演变',
    color: '#A9B4C6',
    bg: 'rgba(169, 180, 198, 0.1)',
    border: 'rgba(169, 180, 198, 0.25)',
  },
};

const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  book: '书籍',
  documentary: '纪录片',
  'oral-history': '口述史',
  article: '文章',
};

// Placeholder repository URL for community contributions / corrections
const CONTRIBUTE_ISSUE_URL =
  'https://github.com/reno-dance-atlas/dance-atlas/issues/new';

export const NodeDrawer: React.FC<NodeDrawerProps> = ({
  data,
  styleId,
  onClose,
  onSelectStyle,
  onOpenMove,
  groovePlayer,
}) => {
  const [deepDiveOpen, setDeepDiveOpen] = useState(true);

  const style = useMemo(
    () => (styleId ? data.styles.find((s) => s.id === styleId) ?? null : null),
    [data.styles, styleId]
  );

  const family = useMemo(
    () => (style ? data.families.find((f) => f.id === style.family) : undefined),
    [data.families, style]
  );

  const lane = useMemo(
    () => (style ? data.lanes.find((l) => l.id === style.lane) : undefined),
    [data.lanes, style]
  );

  const stylesById = useMemo(() => {
    const map = new Map(data.styles.map((s) => [s.id, s]));
    return map;
  }, [data.styles]);

  const musicItems = useMemo(() => {
    if (!style) return [];
    return style.musicIds
      .map((id) => data.music.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
  }, [data.music, style]);

  const groupedEdges = useMemo(() => {
    if (!style) return [];
    const map = new Map<EdgeKind, Array<{ edge: Edge; direction: 'in' | 'out'; otherId: string }>>();
    for (const edge of data.edges) {
      if (edge.source === style.id) {
        const list = map.get(edge.kind) ?? [];
        list.push({ edge, direction: 'out', otherId: edge.target });
        map.set(edge.kind, list);
      } else if (edge.target === style.id) {
        const list = map.get(edge.kind) ?? [];
        list.push({ edge, direction: 'in', otherId: edge.source });
        map.set(edge.kind, list);
      }
    }
    const order: EdgeKind[] = [
      'lineage',
      'move_dna',
      'influence',
      'venue_overlap',
      'contrast',
      'terminology',
    ];
    return order
      .filter((k) => map.has(k))
      .map((kind) => ({ kind, items: map.get(kind)! }));
  }, [data.edges, style]);

  const relatedMoves = useMemo(() => {
    if (!style) return [];
    return data.moves.filter((m) => m.styleIds.includes(style.id));
  }, [data.moves, style]);

  const sourceRefs = useMemo(() => {
    if (!style?.sourceIds?.length) return [];
    return style.sourceIds
      .map((id) => data.sources.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [data.sources, style]);

  if (!style) return null;

  const famColor = family?.color ?? '#9AA0AE';

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-end justify-end md:items-stretch">
      {/* Subtle mobile backdrop */}
      <div
        className="pointer-events-auto absolute inset-0 bg-black/45 backdrop-blur-[2px] md:hidden"
        onClick={onClose}
      />

      <aside
        aria-label={`${style.title} 详情`}
        className="pointer-events-auto relative flex max-h-[84vh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/12 bg-[#0E1119]/95 text-[#F4F1EA] shadow-2xl shadow-black/70 backdrop-blur-xl md:max-h-none md:h-full md:w-[420px] md:rounded-none md:border-y-0 md:border-r-0 md:border-l"
      >
        {/* Top colored hairline */}
        <div
          className="h-[2px] w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${famColor}, rgba(244,241,234,0.12))`,
          }}
        />

        {/* Header */}
        <div className="relative shrink-0 border-b border-white/8 px-5 pt-4 pb-4">
          {/* Mobile grab handle */}
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 md:hidden" />

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭详情面板"
            className="absolute top-4 right-4 grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#B4BDCE] transition hover:border-white/25 hover:bg-white/10 hover:text-[#F4F1EA]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-wrap items-center gap-2 pr-10">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                color: famColor,
                borderColor: `${famColor}44`,
                backgroundColor: `${famColor}14`,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: famColor }}
              />
              {family?.name ?? style.family}
            </span>
            {lane && (
              <span className="rounded-full border border-white/10 bg-white/4 px-2 py-0.5 text-[11px] text-[#B8C0D2]">
                {lane.cn}
              </span>
            )}
            <span className="text-[11px] tracking-wider text-[#8C96AC]">
              {style.yearLabel}
            </span>
          </div>

          <h2 className="font-editorial mt-2.5 pr-8 text-[24px] leading-tight font-bold tracking-wide text-[#F4F1EA]">
            {style.title}
          </h2>
          <p className="mt-1 text-[12.5px] text-[#9AA3B7]">{style.subtitle}</p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-md border border-white/10 bg-[#151925] px-2 py-0.5 text-[11px] text-[#C8D0E0]">
              {SOLO_PARTNER_LABEL[style.soloOrPartner]}
            </span>
            <span className="rounded-md border border-white/10 bg-[#151925] px-2 py-0.5 text-[11px] text-[#C8D0E0]">
              场景 · {SETTING_LABEL[style.setting]}
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-[13px] leading-relaxed">
          {/* Summary */}
          <p className="text-[13.5px] leading-[1.78] text-[#D7DCE8]">{style.summary}</p>

          {/* Controversy Callout */}
          {style.controversy && (
            <div className="rounded-xl border border-[#C98E5B]/35 bg-[#C98E5B]/10 p-3.5">
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wide text-[#EAB67E]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                历史辨析 / 争议提示
              </div>
              <p className="mt-1.5 text-[12.5px] leading-[1.7] text-[#E6D5C3]">
                {style.controversy}
              </p>
            </div>
          )}

          {/* Collapsible Deep Dive */}
          {(style.deepDive || (style.pioneers && style.pioneers.length > 0)) && (
            <section className="overflow-hidden rounded-xl border border-white/10 bg-[#131724]/80">
              <button
                type="button"
                onClick={() => setDeepDiveOpen((prev) => !prev)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition hover:bg-white/4"
              >
                <span className="text-[12px] font-semibold tracking-wide text-[#E8E4DB]">
                  资深舞者深潜 · Deep Dive
                </span>
                {deepDiveOpen ? (
                  <ChevronUp className="h-4 w-4 text-[#8E98AE]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#8E98AE]" />
                )}
              </button>
              {deepDiveOpen && (
                <div className="border-t border-white/8 px-3.5 pt-3 pb-3.5">
                  {style.deepDive && (
                    <p className="text-[12.5px] leading-[1.75] text-[#C5CCD9]">
                      {style.deepDive}
                    </p>
                  )}
                  {style.pioneers && style.pioneers.length > 0 && (
                    <div className="mt-3">
                      <div className="mb-1.5 text-[10.5px] tracking-widest text-[#7F89A0] uppercase">
                        关键先驱 · Pioneers
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {style.pioneers.map((p) => (
                          <span
                            key={p}
                            className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[11.5px] text-[#DCE2EE]"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Music Substrate */}
          {musicItems.length > 0 && (
            <section>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-[#8B95AB] uppercase">
                <Music className="h-3.5 w-3.5" />
                脚下踩的音乐基底
              </div>
              <div className="space-y-2">
                {musicItems.map((m) => {
                  const preset = m.groovePreset ? GROOVE_PRESETS[m.groovePreset] : null;
                  const playingThis =
                    groovePlayer.isPlaying &&
                    m.groovePreset !== undefined &&
                    groovePlayer.activePreset === m.groovePreset;

                  return (
                    <div
                      key={m.id}
                      className="rounded-xl border border-white/10 bg-[#141825]/85 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: m.color }}
                            />
                            <span className="truncate text-[13px] font-semibold text-[#F1EEE7]">
                              {m.title}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#929CB2]">
                            <span>
                              {m.bpmRange[0]}–{m.bpmRange[1]} BPM
                            </span>
                            <span>·</span>
                            <span>{m.rhythmSignature}</span>
                          </div>
                        </div>

                        {m.groovePreset && preset && (
                          <button
                            type="button"
                            onClick={() => groovePlayer.toggle(m.groovePreset!)}
                            className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                              playingThis
                                ? 'border-[#E8B04B]/60 bg-[#E8B04B]/20 text-[#F8D89A]'
                                : 'border-white/15 bg-white/6 text-[#E4E8F2] hover:border-white/30 hover:bg-white/12'
                            }`}
                            title={playingThis ? '停止试听节奏' : `试听 ${preset.name}`}
                          >
                            {playingThis ? (
                              <>
                                <Square className="h-2.5 w-2.5 fill-current" />
                                <span>停止</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-2.5 w-2.5 fill-current" />
                                <span>试听</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11.5px] leading-[1.6] text-[#9AA4B8]">
                        {m.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Related Edges Grouped by Kind */}
          {groupedEdges.length > 0 && (
            <section>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-[#8B95AB] uppercase">
                <Layers className="h-3.5 w-3.5" />
                关联脉络
              </div>
              <div className="space-y-3">
                {groupedEdges.map(({ kind, items }) => {
                  const meta = EDGE_KIND_META[kind];
                  return (
                    <div key={kind}>
                      <div className="mb-1.5 flex items-center gap-2">
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10.5px] font-medium"
                          style={{
                            color: meta.color,
                            backgroundColor: meta.bg,
                            borderColor: meta.border,
                          }}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[10.5px] text-[#6E788E]">
                          {items.length} 条连接
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {items.map(({ edge, direction, otherId }) => {
                          const other = stylesById.get(otherId);
                          if (!other) return null;
                          const otherFam = data.families.find((f) => f.id === other.family);
                          return (
                            <button
                              key={edge.id}
                              type="button"
                              onClick={() => onSelectStyle(other.id)}
                              className="group w-full rounded-xl border border-white/8 bg-[#131722]/75 px-3 py-2 text-left transition hover:border-white/22 hover:bg-[#191F2E]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: otherFam?.color ?? '#9AA0AE' }}
                                  />
                                  <span className="truncate text-[12.5px] font-medium text-[#EEF0F6] group-hover:text-white">
                                    {other.title}
                                  </span>
                                  <span className="shrink-0 text-[10.5px] text-[#7D879D]">
                                    {direction === 'out' ? '→ 下游' : '← 上游'}
                                  </span>
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#6F7990] transition group-hover:translate-x-0.5 group-hover:text-[#F4F1EA]" />
                              </div>
                              <p className="mt-1 text-[11.5px] leading-[1.55] text-[#98A2B7]">
                                {edge.note}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Related Move DNA Lab Cards */}
          {relatedMoves.length > 0 && (
            <section>
              <div className="mb-2 text-[11px] font-semibold tracking-widest text-[#C7A6FF] uppercase">
                关联动作对照台 · Move Lab
              </div>
              <div className="space-y-2">
                {relatedMoves.map((move) => (
                  <button
                    key={move.id}
                    type="button"
                    onClick={() => onOpenMove(move.id)}
                    className="group w-full rounded-xl border border-[#C7A6FF]/28 bg-gradient-to-br from-[#231B38]/65 to-[#141724]/90 p-3 text-left transition hover:border-[#C7A6FF]/55 hover:from-[#2B2046]/80"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-editorial text-[14px] font-semibold text-[#F6F2FF]">
                          {move.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#B7A6D9]">
                          {move.enTitle}
                        </div>
                      </div>
                      <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#C7A6FF] transition group-hover:translate-x-0.5" />
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-[1.55] text-[#CEC6DE]">
                      {move.tagline}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Sources */}
          {sourceRefs.length > 0 && (
            <section>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-[#8B95AB] uppercase">
                <BookOpen className="h-3.5 w-3.5" />
                参考出处
              </div>
              <ul className="space-y-1.5">
                {sourceRefs.map((src) => (
                  <li
                    key={src.id}
                    className="rounded-lg border border-white/7 bg-white/3 px-3 py-2 text-[11.5px] leading-[1.55]"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-[#E0E4EE]">
                        {src.url ? (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 underline decoration-white/25 underline-offset-2 hover:text-white"
                          >
                            {src.title}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          src.title
                        )}
                      </span>
                      <span className="shrink-0 rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-[#9AA4B8]">
                        {SOURCE_KIND_LABEL[src.kind]}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#8A94AA]">
                      {src.author} · {src.year}
                      {src.note ? ` · ${src.note}` : ''}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Subtle contribution link */}
          <div className="border-t border-white/8 pt-3 pb-2">
            <a
              href={CONTRIBUTE_ISSUE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[11.5px] text-[#8C96AC] transition hover:text-[#F4F1EA]"
            >
              <span>补充动作示范或勘误 → GitHub</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
};
