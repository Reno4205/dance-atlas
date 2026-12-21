import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Layers,
  Music,
  Play,
  Square,
  User,
  X,
} from 'lucide-react';
import type {
  AtlasData,
  DanceSetting,
  Edge,
  EdgeKind,
  EvidenceLevel,
  PioneerCategory,
  PioneerProfile,
  SoloOrPartner,
  SourceKind,
} from '../types/atlas';
import { GROOVE_PRESETS, type GroovePlayerState } from '../audio/grooveEngine';
import { useLanguage } from '../i18n/LanguageContext';
import type { UiKey } from '../i18n/ui';
import { getSafeExternalUrl } from '../utils/safeUrl';

export interface NodeDrawerProps {
  data: AtlasData;
  styleId: string | null;
  onClose: () => void;
  onSelectStyle: (styleId: string) => void;
  onOpenMove: (moveId: string) => void;
  groovePlayer: GroovePlayerState;
}

const SOLO_PARTNER_LABEL: Record<SoloOrPartner, UiKey> = {
  solo: 'sheet.solo',
  partner: 'sheet.partner',
  both: 'sheet.both',
  group: 'sheet.group',
};

const SETTING_LABEL: Record<DanceSetting, UiKey> = {
  street: 'sheet.settingStreet',
  club: 'sheet.settingClub',
  social: 'sheet.settingSocial',
  stage: 'sheet.settingStage',
  'sacred-folk': 'sheet.settingSacred',
  competition: 'sheet.settingCompetition',
  industry: 'sheet.settingIndustry',
};

const EDGE_KIND_META: Record<
  EdgeKind,
  { labelKey: UiKey; color: string; bg: string; border: string }
> = {
  lineage: {
    labelKey: 'edge.lineage',
    color: '#F4F1EA',
    bg: 'rgba(244, 241, 234, 0.08)',
    border: 'rgba(244, 241, 234, 0.22)',
  },
  influence: {
    labelKey: 'edge.influence',
    color: '#9FB6E8',
    bg: 'rgba(159, 182, 232, 0.1)',
    border: 'rgba(159, 182, 232, 0.25)',
  },
  move_dna: {
    labelKey: 'edge.move_dna',
    color: '#C7A6FF',
    bg: 'rgba(199, 166, 255, 0.12)',
    border: 'rgba(199, 166, 255, 0.3)',
  },
  venue_overlap: {
    labelKey: 'edge.venue_overlap',
    color: '#5ED4B8',
    bg: 'rgba(94, 212, 184, 0.1)',
    border: 'rgba(94, 212, 184, 0.28)',
  },
  contrast: {
    labelKey: 'edge.contrast',
    color: '#F59E56',
    bg: 'rgba(245, 158, 86, 0.12)',
    border: 'rgba(245, 158, 86, 0.32)',
  },
  terminology: {
    labelKey: 'edge.terminology',
    color: '#A9B4C6',
    bg: 'rgba(169, 180, 198, 0.1)',
    border: 'rgba(169, 180, 198, 0.25)',
  },
};

const SOURCE_KIND_LABEL: Record<SourceKind, UiKey> = {
  book: 'sheet.sourceBook',
  documentary: 'sheet.sourceDocumentary',
  'oral-history': 'sheet.sourceOralHistory',
  article: 'sheet.sourceArticle',
};

const PIONEER_CAT_META: Record<PioneerCategory, { labelKey: UiKey; className: string }> = {
  dancer: {
    labelKey: 'pioneer.catDancer',
    className: 'border-amber-300/35 bg-amber-500/12 text-amber-200',
  },
  musician: {
    labelKey: 'pioneer.catMusician',
    className: 'border-emerald-300/35 bg-emerald-500/12 text-emerald-200',
  },
  dj: {
    labelKey: 'pioneer.catDj',
    className: 'border-sky-300/35 bg-sky-500/12 text-sky-200',
  },
  architect: {
    labelKey: 'pioneer.catArchitect',
    className: 'border-purple-300/35 bg-purple-500/12 text-purple-200',
  },
};

function getInitials(name: string): string {
  const parts = name
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return name.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const EVIDENCE_BADGE_STYLE: Record<
  EvidenceLevel,
  { labelKey: UiKey; className: string }
> = {
  documented: {
    labelKey: 'evidence.documented',
    className: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200/85',
  },
  scholarly_framework: {
    labelKey: 'evidence.scholarly_framework',
    className: 'border-indigo-400/35 bg-indigo-500/14 text-indigo-200',
  },
  comparative_note: {
    labelKey: 'evidence.comparative_note',
    className: 'border-cyan-400/35 bg-cyan-500/12 text-cyan-200',
  },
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
  const { isEn, t } = useLanguage();
  const [deepDiveOpen, setDeepDiveOpen] = useState(true);
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(() => new Set());
  const pioneerScrollRef = useRef<HTMLDivElement | null>(null);

  const style = useMemo(
    () => (styleId ? data.styles.find((s) => s.id === styleId) ?? null : null),
    [data.styles, styleId]
  );

  useEffect(() => {
    pioneerScrollRef.current?.scrollTo({ left: 0 });
  }, [style?.id]);

  const matchedPioneers = useMemo<PioneerProfile[]>(() => {
    if (!style) return [];
    const list = data.pioneers ?? [];
    if (list.length === 0) return [];
    const idSet = new Set(style.pioneerIds ?? []);
    return list.filter((p) => idSet.has(p.id) || (p.styleIds ?? []).includes(style.id));
  }, [data.pioneers, style]);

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
        aria-label={t('sheet.drawerAria', { title: style.title })}
        className="pointer-events-auto relative flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/12 bg-[#0E1119]/95 text-[#F4F1EA] shadow-2xl shadow-black/70 backdrop-blur-xl md:h-full md:max-h-none md:w-[420px] md:rounded-none md:border-y-0 md:border-r-0 md:border-l"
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
            aria-label={t('sheet.closeDrawer')}
            className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#B4BDCE] transition hover:border-white/25 hover:bg-white/10 hover:text-[#F4F1EA]"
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
                {isEn ? lane.en : lane.cn}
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
              {t(SOLO_PARTNER_LABEL[style.soloOrPartner])}
            </span>
            <span className="rounded-md border border-white/10 bg-[#151925] px-2 py-0.5 text-[11px] text-[#C8D0E0]">
              {t('sheet.settingPrefix', { setting: t(SETTING_LABEL[style.setting]) })}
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
                {t('sheet.controversy')}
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
                  {t('sheet.deepDiveDrawer')}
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
                  {matchedPioneers.length === 0 && style.pioneers && style.pioneers.length > 0 && (
                    <div className="mt-3">
                      <div className="mb-1.5 text-[10.5px] tracking-widest text-[#7F89A0] uppercase">
                        {t('sheet.keyFigures')}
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

          {/* Pioneers Horizontal Snap-Scroll Carousel */}
          {matchedPioneers.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold tracking-widest text-[#8B95AB] uppercase">
                  <User className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span className="truncate">{t('sheet.pioneers')}</span>
                  {matchedPioneers.length > 1 && (
                    <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-normal tracking-normal normal-case text-[#9AA4B8]">
                      {t('pioneer.countScroll', { count: matchedPioneers.length })}
                    </span>
                  )}
                </div>
                {matchedPioneers.length > 1 && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={t('pioneer.prevAria')}
                      onClick={() =>
                        pioneerScrollRef.current?.scrollBy({ left: -274, behavior: 'smooth' })
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-full border border-white/14 bg-white/[0.05] text-[#9AA4B8] transition-colors hover:border-amber-300/50 hover:bg-amber-500/12 hover:text-amber-100 cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('pioneer.nextAria')}
                      onClick={() =>
                        pioneerScrollRef.current?.scrollBy({ left: 274, behavior: 'smooth' })
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-full border border-white/14 bg-white/[0.05] text-[#9AA4B8] transition-colors hover:border-amber-300/50 hover:bg-amber-500/12 hover:text-amber-100 cursor-pointer"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div
                ref={pioneerScrollRef}
                className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1.5 [scrollbar-width:thin]"
              >
                {matchedPioneers.map((p) => {
                  const hasPhoto = Boolean(p.photo && !failedPhotos.has(p.photo));
                  const catMeta = p.category ? PIONEER_CAT_META[p.category] : null;
                  const crossCount = p.styleIds?.length ?? 0;
                  return (
                    <div
                      key={p.id}
                      title={
                        hasPhoto && p.photoCredit
                          ? `${t('constellation.photoCreditPrefix')}${p.photoCredit}`
                          : p.name
                      }
                      className={`${
                        matchedPioneers.length === 1 ? 'w-full' : 'w-[258px] shrink-0 snap-start'
                      } rounded-xl border border-white/10 bg-[#121726]/85 p-3 flex flex-col gap-2`}
                    >
                      <div className="flex items-start gap-2.5">
                        {hasPhoto ? (
                          <img
                            src={p.photo}
                            alt={p.cnName ? `${p.name} (${p.cnName})` : p.name}
                            title={
                              p.photoCredit
                                ? `${t('constellation.photoCreditPrefix')}${p.photoCredit}`
                                : p.name
                            }
                            loading="lazy"
                            onError={() => {
                              setFailedPhotos((prev) => {
                                const next = new Set(prev);
                                next.add(p.photo!);
                                return next;
                              });
                            }}
                            className="h-11 w-11 shrink-0 rounded-xl border border-amber-300/35 object-cover object-top shadow-md"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-amber-700/20 font-editorial text-xs font-semibold text-amber-200 shadow-inner">
                            {getInitials(p.name)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold leading-tight text-[#F4F1EA]">
                            {p.name}
                          </p>
                          {p.cnName && !isEn && (
                            <p className="truncate text-[11px] leading-tight text-amber-200/85 mt-0.5">
                              {p.cnName}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {catMeta && (
                              <span
                                className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium leading-none ${catMeta.className}`}
                              >
                                {t(catMeta.labelKey)}
                              </span>
                            )}
                            {crossCount > 1 && (
                              <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] font-medium leading-none text-emerald-200">
                                {t('pioneer.crossStyles', { count: crossCount })}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 truncate text-[10px] font-mono text-[#8E98AE]">
                            {p.era}
                          </p>
                        </div>
                      </div>
                      <p className="line-clamp-3 text-[11.5px] leading-relaxed text-[#C8D0E0]">
                        {p.bio}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Music Substrate */}
          {musicItems.length > 0 && (
            <section>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-[#8B95AB] uppercase">
                <Music className="h-3.5 w-3.5" />
                {t('sheet.musicSubstrate')}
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
                            title={
                              playingThis
                                ? t('sheet.stopBeatTitle')
                                : t('sheet.previewBeatTitle', {
                                    name: isEn ? preset.enName : preset.name,
                                  })
                            }
                          >
                            {playingThis ? (
                              <>
                                <Square className="h-2.5 w-2.5 fill-current" />
                                <span>{t('sheet.stopBeat')}</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-2.5 w-2.5 fill-current" />
                                <span>{t('sheet.previewBeat')}</span>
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
                {t('sheet.connections')}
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
                          {t(meta.labelKey)}
                        </span>
                        <span className="text-[10.5px] text-[#6E788E]">
                          {t('sheet.linksCount', { count: items.length })}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {items.map(({ edge, direction, otherId }) => {
                          const other = stylesById.get(otherId);
                          if (!other) return null;
                          const otherFam = data.families.find((f) => f.id === other.family);
                          const evidenceMeta = EVIDENCE_BADGE_STYLE[edge.evidenceLevel] ?? EVIDENCE_BADGE_STYLE.documented;
                          return (
                            <button
                              key={edge.id}
                              type="button"
                              onClick={() => onSelectStyle(other.id)}
                              className="group w-full rounded-xl border border-white/8 bg-[#131722]/75 px-3 py-2 text-left transition hover:border-white/22 hover:bg-[#191F2E]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: otherFam?.color ?? '#9AA0AE' }}
                                  />
                                  <span className="truncate text-[12.5px] font-medium text-[#EEF0F6] group-hover:text-white">
                                    {other.title}
                                  </span>
                                  <span className="shrink-0 text-[10.5px] text-[#7D879D]">
                                    {direction === 'out' ? t('sheet.outgoing') : t('sheet.incoming')}
                                  </span>
                                  <span
                                    className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium ${evidenceMeta.className}`}
                                  >
                                    {t(evidenceMeta.labelKey)}
                                  </span>
                                </div>
                                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6F7990] transition group-hover:translate-x-0.5 group-hover:text-[#F4F1EA]" />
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
                {t('sheet.relatedMoveLab')}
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
                {t('sheet.sourcesShort')}
              </div>
              <ul className="space-y-1.5">
                {sourceRefs.map((src) => {
                  const safeUrl = getSafeExternalUrl(src.url);
                  return (
                  <li
                    key={src.id}
                    className="rounded-lg border border-white/7 bg-white/3 px-3 py-2 text-[11.5px] leading-[1.55]"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-[#E0E4EE]">
                        {safeUrl ? (
                          <a
                            href={safeUrl}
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
                        {t(SOURCE_KIND_LABEL[src.kind])}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#8A94AA]">
                      {src.author} ({src.year})
                      {src.publisher ? ` · ${src.publisher}` : ''}
                      {src.isbn ? ` · ISBN ${src.isbn}` : ''}
                      {src.note ? ` · ${src.note}` : ''}
                    </div>
                  </li>
                  );
                })}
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
              <span>{t('sheet.contribute')}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
};
