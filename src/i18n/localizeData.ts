import type { AtlasData } from '../types/atlas';
import type { AtlasEnOverlay, Lang } from './types';

const EN_UNPROFILED_PIONEER_MAP: Record<string, string> = {
  '约鲁巴传统鼓手与祭祀社群': 'Yoruba traditional drummers & ceremonial communities',
  'Yoruba / Lucumí 祭祀社群': 'Yoruba / Lucumí ceremonial communities',
  '卡利当地舞厅社群': 'Cali social dancehall community',
  '全球街舞与编舞社群反思': 'Global street & choreography communities',
};

function translatePhotoCreditEn(credit?: string): string | undefined {
  if (!credit) return credit;
  return credit
    .replace('组合档案，图为 Machito · ', 'Group profile; portrait of Machito · ')
    .replace('YouTube 教学视频帧', 'YouTube instructional video frame')
    .replace('YouTube 教学/影像帧', 'YouTube instructional/archival frame')
    .replace('YouTube 影像帧', 'YouTube video frame')
    .replace('YouTube 档案帧', 'YouTube archival frame')
    .replace('Wikimedia Commons 公开影像', 'Wikimedia Commons');
}

export function localizeAtlasData(
  base: AtlasData,
  en: AtlasEnOverlay,
  lang: Lang,
): AtlasData {
  if (lang === 'zh') return base;

  const families = base.families.map((f) => {
    const ov = en.families?.[f.id];
    return {
      ...f,
      name: ov?.name ?? f.en ?? f.name,
      description: ov?.description ?? f.description,
    };
  });

  const lanes = base.lanes.map((l) => {
    const ov = en.lanes?.[l.id];
    return {
      ...l,
      cn: ov?.cn ?? l.en ?? l.cn,
    };
  });

  const music = base.music.map((m) => {
    const ov = en.music?.[m.id];
    if (!ov) return m;
    return {
      ...m,
      title: ov.title ?? m.title,
      rhythmSignature: ov.rhythmSignature ?? m.rhythmSignature,
      description: ov.description ?? m.description,
    };
  });

  const styles = base.styles.map((s) => {
    const ov = en.styles?.[s.id];
    if (!ov) return s;
    const nextGeo = s.geo
      ? {
          ...s.geo,
          city: ov.city ?? s.geo.city,
          country: ov.country ?? s.geo.country,
          venue: ov.venue ?? s.geo.venue,
        }
      : undefined;
    const nextVideos = s.videos
      ? {
          ...s.videos,
          caption: ov.videoCaption ?? s.videos.caption,
        }
      : undefined;
    return {
      ...s,
      title: ov.title ?? s.title,
      subtitle: ov.subtitle ?? s.subtitle,
      yearLabel: ov.yearLabel ?? s.yearLabel,
      displayYearShort: ov.displayYearShort ?? s.displayYearShort,
      summary: ov.summary ?? s.summary,
      deepDive: ov.deepDive ?? s.deepDive,
      controversy: ov.controversy ?? s.controversy,
      pioneers: s.pioneers?.map((name) => EN_UNPROFILED_PIONEER_MAP[name] ?? name),
      geo: nextGeo,
      videos: nextVideos,
    };
  });

  const edges = base.edges.map((e) => {
    const ov = en.edges?.[e.id];
    return ov ? { ...e, note: ov.note } : e;
  });

  const pioneers = base.pioneers.map((p) => {
    const ov = en.pioneers?.[p.id];
    const fallbackCredit = translatePhotoCreditEn(p.photoCredit);
    if (!ov) return fallbackCredit !== p.photoCredit ? { ...p, photoCredit: fallbackCredit } : p;
    return {
      ...p,
      role: ov.role ?? p.role,
      era: ov.era ?? p.era,
      city: ov.city ?? p.city,
      bio: ov.bio ?? p.bio,
      signatureNote: ov.signatureNote ?? p.signatureNote,
      photoCredit: ov.photoCredit ?? fallbackCredit,
    };
  });

  const moves = base.moves.map((mv) => {
    const ov = en.moves?.[mv.id];
    if (!ov) return { ...mv, title: mv.enTitle || mv.title };
    const comparisons = mv.comparisons.map((c) => {
      const cov = ov.comparisons?.[c.styleId];
      if (!cov) return c;
      return {
        ...c,
        styleLabel: cov.styleLabel ?? c.styleLabel,
        accentCue: cov.accentCue ?? c.accentCue,
        bodyMechanics: cov.bodyMechanics ?? c.bodyMechanics,
        musicality: cov.musicality ?? c.musicality,
      };
    });
    return {
      ...mv,
      title: ov.title ?? mv.enTitle ?? mv.title,
      evidenceNote: ov.evidenceNote ?? mv.evidenceNote,
      tagline: ov.tagline ?? mv.tagline,
      beginnerSummary: ov.beginnerSummary ?? mv.beginnerSummary,
      veteranInsight: ov.veteranInsight ?? mv.veteranInsight,
      comparisons,
    };
  });

  const trails = base.trails.map((tr) => {
    const ov = en.trails?.[tr.id];
    if (!ov) return tr;
    const stops = tr.stops.map((st, idx) => {
      const sov = ov.stops?.[idx];
      if (!sov) return st;
      return {
        ...st,
        title: sov.title ?? st.title,
        narrative: sov.narrative ?? st.narrative,
        miniChallenge:
          st.miniChallenge && sov.miniChallenge
            ? {
                ...st.miniChallenge,
                question: sov.miniChallenge.question,
                options: sov.miniChallenge.options,
                explanation: sov.miniChallenge.explanation,
              }
            : st.miniChallenge,
      };
    });
    return {
      ...tr,
      title: ov.title ?? tr.title,
      stampTitle: ov.stampTitle ?? tr.stampTitle,
      intro: ov.intro ?? tr.intro,
      stops,
    };
  });

  const sources = base.sources.map((src) => {
    const ov = en.sources?.[src.id];
    return ov?.note ? { ...src, note: ov.note } : src;
  });

  return {
    ...base,
    families,
    lanes,
    music,
    styles,
    edges,
    pioneers,
    moves,
    trails,
    sources,
  };
}
