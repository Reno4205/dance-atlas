import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';
import type { AtlasData } from '../src/types/atlas.ts';
import type { AtlasEnOverlay } from '../src/i18n/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const OUT_DIR = path.join(ROOT_DIR, 'src', 'generated');
const OUT_FILE = path.join(OUT_DIR, 'atlas-data.json');
const OUT_EN_FILE = path.join(OUT_DIR, 'atlas-i18n-en.json');

const GroovePresetIdSchema = z.enum([
  'salsa-clave',
  'funk-one',
  'hiphop-boombap',
  'house-4floor',
  'rumba-guaguanco',
  'swing-lindy',
  'bachata-martillo',
]);

const FamilySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  en: z.string().min(1),
  color: z.string().min(1),
  description: z.string().optional(),
});

const LaneSchema = z.object({
  id: z.string().min(1),
  order: z.number().int(),
  cn: z.string().min(1),
  en: z.string().min(1),
});

const MusicBarSchema = z.object({
  id: z.string().min(1),
  track: z.number().int().min(0).max(8),
  from: z.number(),
  to: z.number(),
  title: z.string().min(1),
  color: z.string().min(1),
  bpmRange: z.tuple([z.number(), z.number()]),
  rhythmSignature: z.string().min(1),
  groovePreset: GroovePresetIdSchema.optional(),
  description: z.string().min(1),
});

const GeoRegionSchema = z.enum([
  'north-america',
  'caribbean',
  'south-america',
  'africa',
  'europe',
  'east-asia',
]);

const StyleGeoSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  city: z.string().min(1),
  country: z.string().min(1),
  region: GeoRegionSchema,
  venue: z.string().optional(),
  clusterId: z.string().min(1),
});

const PioneerProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  cnName: z.string().optional(),
  category: z.enum(['dancer', 'musician', 'dj', 'architect']).optional(),
  era: z.string().min(1),
  city: z.string().min(1),
  role: z.string().min(1),
  bio: z.string().min(1),
  styleIds: z.array(z.string()),
  signatureNote: z.string().optional(),
  photo: z.string().optional(),
  photoCredit: z.string().optional(),
});

const StyleNodeSchema = z.object({
  id: z.string().min(1),
  lane: z.string().min(1),
  track: z.number().int().min(0).max(2),
  year: z.number().int().min(1850).max(2026),
  yearLabel: z.string().min(1),
  displayYearShort: z.string().min(1).optional(),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  family: z.string().min(1),
  soloOrPartner: z.enum(['solo', 'partner', 'both', 'group']),
  setting: z.enum([
    'street',
    'club',
    'social',
    'stage',
    'sacred-folk',
    'competition',
    'industry',
  ]),
  summary: z.string().min(1),
  deepDive: z.string().optional(),
  pioneers: z.array(z.string()).optional(),
  pioneerIds: z.array(z.string()).optional(),
  geo: StyleGeoSchema,
  musicIds: z.array(z.string()),
  sourceIds: z.array(z.string()).optional(),
  controversy: z.string().optional(),
});

const EvidenceLevelSchema = z.enum([
  'documented',
  'scholarly_framework',
  'comparative_note',
]);

const EdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  kind: z.enum([
    'lineage',
    'influence',
    'move_dna',
    'venue_overlap',
    'contrast',
    'terminology',
  ]),
  evidenceLevel: EvidenceLevelSchema,
  note: z.string().min(1),
  sourceIds: z.array(z.string()).optional(),
});

const VideoClipBiliSchema = z.object({
  bvid: z.string().min(1),
  title: z.string().min(1),
  startSec: z.number().min(0).optional(),
  status: z.enum(['candidate', 'verified']),
});

const VideoClipYtSchema = z.object({
  videoId: z.string().min(1),
  title: z.string().min(1),
  startSec: z.number().min(0).optional(),
  endSec: z.number().min(0).optional(),
  status: z.enum(['candidate', 'verified']),
});

const StyleVideoSetSchema = z.object({
  bilibili: VideoClipBiliSchema.optional(),
  youtube: VideoClipYtSchema.optional(),
  searchQueryBili: z.string().min(1),
  searchQueryYt: z.string().min(1),
  caption: z.string().optional(),
});

const StyleVideoEntrySchema = z.object({
  styleId: z.string().min(1),
  videos: StyleVideoSetSchema,
});

const MoveComparisonSchema = z.object({
  styleId: z.string().min(1),
  styleLabel: z.string().min(1),
  accentCue: z.string().min(1),
  bodyMechanics: z.string().min(1),
  musicality: z.string().min(1),
  videos: z.object({
    bilibili: VideoClipBiliSchema.optional(),
    youtube: VideoClipYtSchema.optional(),
    searchQueryBili: z.string().min(1),
    searchQueryYt: z.string().min(1),
  }),
});

const MoveMashupChapterSchema = z.object({
  timeSec: z.number().min(0),
  label: z.string().min(1),
  enLabel: z.string().optional(),
  styleId: z.string().optional(),
});

const MoveMashupVideoSchema = z.object({
  durationLabel: z.string().optional(),
  localSrc: z.string().optional(),
  bilibili: VideoClipBiliSchema.optional(),
  youtube: VideoClipYtSchema.optional(),
  chapters: z.array(MoveMashupChapterSchema).optional(),
});

const MoveDNASchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  enTitle: z.string().min(1),
  category: z.enum([
    'footwork',
    'isolation-wave',
    'groove-rhythm',
    'history-contrast',
  ]),
  evidenceLevel: EvidenceLevelSchema,
  evidenceNote: z.string().optional(),
  tagline: z.string().min(1),
  beginnerSummary: z.string().min(1),
  veteranInsight: z.string().min(1),
  styleIds: z.array(z.string()),
  groovePresets: z.array(GroovePresetIdSchema).optional(),
  sourceIds: z.array(z.string()).optional(),
  mashupVideo: MoveMashupVideoSchema.optional(),
  comparisons: z.array(MoveComparisonSchema),
});

const MiniChallengeSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().min(0),
  explanation: z.string().min(1),
});

const TrailStopSchema = z.object({
  title: z.string().min(1),
  focusStyleIds: z.array(z.string()),
  focusMoveId: z.string().optional(),
  groovePreset: GroovePresetIdSchema.optional(),
  narrative: z.string().min(1),
  miniChallenge: MiniChallengeSchema.optional(),
});

const TrailSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  audience: z.enum(['beginner', 'crossover', 'veteran']),
  durationMin: z.number().positive(),
  stampTitle: z.string().min(1),
  stampCode: z.string().min(1),
  intro: z.string().min(1),
  stops: z.array(TrailStopSchema).min(1),
});

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const SourceRefSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  author: z.string().min(1),
  year: z.union([z.string(), z.number()]),
  kind: z.enum(['book', 'documentary', 'oral-history', 'article']),
  publisher: z.string().optional(),
  isbn: z.string().optional(),
  url: z
    .string()
    .refine(isSafeHttpUrl, { message: 'Source URL must use http:// or https://' })
    .optional(),
  note: z.string().optional(),
});

const AtlasEnOverlaySchema = z.object({
  families: z
    .record(z.string(), z.object({ name: z.string().min(1), description: z.string().optional() }))
    .optional(),
  lanes: z.record(z.string(), z.object({ cn: z.string().optional() })).optional(),
  music: z
    .record(
      z.string(),
      z.object({
        title: z.string().optional(),
        rhythmSignature: z.string().optional(),
        description: z.string().optional(),
      }),
    )
    .optional(),
  styles: z
    .record(
      z.string(),
      z.object({
        title: z.string().optional(),
        subtitle: z.string().optional(),
        yearLabel: z.string().optional(),
        displayYearShort: z.string().min(1).optional(),
        summary: z.string().optional(),
        deepDive: z.string().optional(),
        controversy: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
        venue: z.string().optional(),
        videoCaption: z.string().optional(),
      }),
    )
    .optional(),
  edges: z.record(z.string(), z.object({ note: z.string().min(1) })).optional(),
  pioneers: z
    .record(
      z.string(),
      z.object({
        role: z.string().optional(),
        era: z.string().optional(),
        city: z.string().optional(),
        bio: z.string().optional(),
        signatureNote: z.string().optional(),
        photoCredit: z.string().optional(),
      }),
    )
    .optional(),
  moves: z
    .record(
      z.string(),
      z.object({
        title: z.string().optional(),
        evidenceNote: z.string().optional(),
        tagline: z.string().optional(),
        beginnerSummary: z.string().optional(),
        veteranInsight: z.string().optional(),
        comparisons: z
          .record(
            z.string(),
            z.object({
              styleLabel: z.string().optional(),
              accentCue: z.string().optional(),
              bodyMechanics: z.string().optional(),
              musicality: z.string().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
  trails: z
    .record(
      z.string(),
      z.object({
        title: z.string().optional(),
        stampTitle: z.string().optional(),
        intro: z.string().optional(),
        stops: z
          .array(
            z.object({
              title: z.string().optional(),
              narrative: z.string().optional(),
              miniChallenge: z
                .object({
                  question: z.string().min(1),
                  options: z.array(z.string().min(1)).min(2),
                  explanation: z.string().min(1),
                })
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
  sources: z.record(z.string(), z.object({ note: z.string().optional() })).optional(),
});

function readYamlFile(filePath: string): unknown {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required file: ${path.relative(ROOT_DIR, filePath)}`);
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  return YAML.parse(raw);
}

function listYamlFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    throw new Error(`Missing required directory: ${path.relative(ROOT_DIR, dirPath)}`);
  }
  return fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
    .sort()
    .map((f) => path.join(dirPath, f));
}

function formatZodError(err: z.ZodError, context: string): string[] {
  return err.issues.map((issue) => {
    const loc = issue.path.length > 0 ? issue.path.join('.') : '(root)';
    return `[${context}] ${loc}: ${issue.message}`;
  });
}

function parseArrayFile<T>(
  filePath: string,
  itemSchema: z.ZodType<T>,
  errors: string[],
): T[] {
  const rel = path.relative(ROOT_DIR, filePath);
  let raw: unknown;
  try {
    raw = readYamlFile(filePath);
  } catch (e) {
    errors.push(`[${rel}] ${(e as Error).message}`);
    return [];
  }
  const parsed = z.array(itemSchema).safeParse(raw);
  if (!parsed.success) {
    errors.push(...formatZodError(parsed.error, rel));
    return [];
  }
  return parsed.data;
}

function parseObjectOrArrayDir<T>(
  dirPath: string,
  itemSchema: z.ZodType<T>,
  errors: string[],
): T[] {
  let files: string[];
  try {
    files = listYamlFiles(dirPath);
  } catch (e) {
    errors.push((e as Error).message);
    return [];
  }
  const results: T[] = [];
  for (const filePath of files) {
    const rel = path.relative(ROOT_DIR, filePath);
    let raw: unknown;
    try {
      raw = readYamlFile(filePath);
    } catch (e) {
      errors.push(`[${rel}] ${(e as Error).message}`);
      continue;
    }
    if (Array.isArray(raw)) {
      const parsed = z.array(itemSchema).safeParse(raw);
      if (!parsed.success) {
        errors.push(...formatZodError(parsed.error, rel));
      } else {
        results.push(...parsed.data);
      }
    } else {
      const parsed = itemSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push(...formatZodError(parsed.error, rel));
      } else {
        results.push(parsed.data);
      }
    }
  }
  return results;
}

function checkUniqueIds(
  label: string,
  items: Array<{ id: string }>,
  errors: string[],
): Set<string> {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) {
      errors.push(`[duplicate-id] Duplicate ${label} id: "${item.id}"`);
    }
    seen.add(item.id);
  }
  return seen;
}

function main(): void {
  const errors: string[] = [];

  const families = parseArrayFile(
    path.join(DATA_DIR, 'families.yaml'),
    FamilySchema,
    errors,
  );
  const lanes = parseArrayFile(
    path.join(DATA_DIR, 'lanes.yaml'),
    LaneSchema,
    errors,
  );
  const music = parseArrayFile(
    path.join(DATA_DIR, 'music.yaml'),
    MusicBarSchema,
    errors,
  );
  const sources = parseArrayFile(
    path.join(DATA_DIR, 'sources.yaml'),
    SourceRefSchema,
    errors,
  );
  const edges = parseArrayFile(
    path.join(DATA_DIR, 'edges.yaml'),
    EdgeSchema,
    errors,
  );
  const pioneers = parseArrayFile(
    path.join(DATA_DIR, 'pioneers.yaml'),
    PioneerProfileSchema,
    errors,
  );
  const styleVideoEntries: z.infer<typeof StyleVideoEntrySchema>[] = [];
  const styleVideoFiles = fs
    .readdirSync(DATA_DIR)
    .filter((f) => /^style-videos.*\.ya?ml$/.test(f))
    .sort()
    .map((f) => path.join(DATA_DIR, f));
  if (styleVideoFiles.length === 0) {
    errors.push('[data] No style-videos*.yaml files found under data/');
  } else {
    for (const filePath of styleVideoFiles) {
      styleVideoEntries.push(...parseArrayFile(filePath, StyleVideoEntrySchema, errors));
    }
  }

  // Styles: merge arrays from all data/styles/*.yaml
  const styles: z.infer<typeof StyleNodeSchema>[] = [];
  try {
    const styleFiles = listYamlFiles(path.join(DATA_DIR, 'styles'));
    for (const filePath of styleFiles) {
      styles.push(...parseArrayFile(filePath, StyleNodeSchema, errors));
    }
  } catch (e) {
    errors.push((e as Error).message);
  }

  // Moves: single object per file or array defensively
  const moves = parseObjectOrArrayDir(
    path.join(DATA_DIR, 'moves'),
    MoveDNASchema,
    errors,
  );

  // Trails: single object per file or array defensively
  const trails = parseObjectOrArrayDir(
    path.join(DATA_DIR, 'trails'),
    TrailSchema,
    errors,
  );

  // Uniqueness checks
  const familyIds = checkUniqueIds('family', families, errors);
  const laneIds = checkUniqueIds('lane', lanes, errors);
  const musicIds = checkUniqueIds('music', music, errors);
  const styleIds = checkUniqueIds('style', styles, errors);
  checkUniqueIds('edge', edges, errors);
  const moveIds = checkUniqueIds('move', moves, errors);
  checkUniqueIds('trail', trails, errors);
  const sourceIds = checkUniqueIds('source', sources, errors);
  const pioneerIds = checkUniqueIds('pioneer', pioneers, errors);

  // Merge style-videos onto matching styles
  const styleVideoMap = new Map<string, z.infer<typeof StyleVideoSetSchema>>();
  for (const entry of styleVideoEntries) {
    if (!styleIds.has(entry.styleId)) {
      errors.push(`[ref] style-videos references unknown styleId "${entry.styleId}"`);
    }
    if (styleVideoMap.has(entry.styleId)) {
      errors.push(`[duplicate-id] Duplicate style-videos styleId: "${entry.styleId}"`);
    }
    styleVideoMap.set(entry.styleId, entry.videos);
  }
  const mergedStyles = styles.map((s) => {
    const videos = styleVideoMap.get(s.id);
    return videos ? { ...s, videos } : s;
  });

  // Hard CI guards for verifiable citation rigor
  const BANNED_SOURCE_IDS = new Set(['wikipedia-ref', 'how-to-dance-hiphop']);
  for (const src of sources) {
    if (BANNED_SOURCE_IDS.has(src.id)) {
      errors.push(`[citation-policy] Banned placeholder/generic source id found: "${src.id}"`);
    }
  }

  // Referential integrity checks
  for (const s of styles) {
    if (!laneIds.has(s.lane)) {
      errors.push(`[ref] Style "${s.id}" references unknown lane "${s.lane}"`);
    }
    if (!familyIds.has(s.family)) {
      errors.push(`[ref] Style "${s.id}" references unknown family "${s.family}"`);
    }
    for (const mid of s.musicIds) {
      if (!musicIds.has(mid)) {
        errors.push(`[ref] Style "${s.id}" references unknown musicId "${mid}"`);
      }
    }
    if (!s.sourceIds || s.sourceIds.length === 0) {
      errors.push(`[citation-policy] Style "${s.id}" must cite at least one verifiable sourceId`);
    }
    for (const sid of s.sourceIds ?? []) {
      if (!sourceIds.has(sid)) {
        errors.push(`[ref] Style "${s.id}" references unknown sourceId "${sid}"`);
      }
    }
    for (const pid of s.pioneerIds ?? []) {
      if (!pioneerIds.has(pid)) {
        errors.push(`[ref] Style "${s.id}" references unknown pioneerId "${pid}"`);
      }
    }
  }

  for (const p of pioneers) {
    for (const sid of p.styleIds) {
      if (!styleIds.has(sid)) {
        errors.push(`[ref] Pioneer "${p.id}" references unknown styleId "${sid}"`);
      }
    }
  }

  for (const e of edges) {
    if (!styleIds.has(e.source)) {
      errors.push(`[ref] Edge "${e.id}" references unknown source style "${e.source}"`);
    }
    if (!styleIds.has(e.target)) {
      errors.push(`[ref] Edge "${e.id}" references unknown target style "${e.target}"`);
    }
    if (e.evidenceLevel !== 'comparative_note' && (!e.sourceIds || e.sourceIds.length === 0)) {
      errors.push(
        `[citation-policy] Edge "${e.id}" (${e.evidenceLevel}) must cite at least one verifiable sourceId`,
      );
    }
    for (const sid of e.sourceIds ?? []) {
      if (!sourceIds.has(sid)) {
        errors.push(`[ref] Edge "${e.id}" references unknown sourceId "${sid}"`);
      }
    }
  }

  for (const m of moves) {
    for (const sid of m.styleIds) {
      if (!styleIds.has(sid)) {
        errors.push(`[ref] Move "${m.id}" references unknown styleId "${sid}"`);
      }
    }
    for (const c of m.comparisons) {
      if (!styleIds.has(c.styleId)) {
        errors.push(
          `[ref] Move "${m.id}" comparison references unknown styleId "${c.styleId}"`,
        );
      }
    }
    if (m.evidenceLevel !== 'comparative_note' && (!m.sourceIds || m.sourceIds.length === 0)) {
      errors.push(
        `[citation-policy] Move "${m.id}" (${m.evidenceLevel}) must cite at least one verifiable sourceId`,
      );
    }
    for (const srcId of m.sourceIds ?? []) {
      if (!sourceIds.has(srcId)) {
        errors.push(`[ref] Move "${m.id}" references unknown sourceId "${srcId}"`);
      }
    }
  }

  for (const t of trails) {
    for (let i = 0; i < t.stops.length; i++) {
      const stop = t.stops[i];
      for (const sid of stop.focusStyleIds) {
        if (!styleIds.has(sid)) {
          errors.push(
            `[ref] Trail "${t.id}" stop[${i}] ("${stop.title}") references unknown styleId "${sid}"`,
          );
        }
      }
      if (stop.focusMoveId && !moveIds.has(stop.focusMoveId)) {
        errors.push(
          `[ref] Trail "${t.id}" stop[${i}] ("${stop.title}") references unknown focusMoveId "${stop.focusMoveId}"`,
        );
      }
      if (
        stop.miniChallenge &&
        stop.miniChallenge.correctIndex >= stop.miniChallenge.options.length
      ) {
        errors.push(
          `[ref] Trail "${t.id}" stop[${i}] ("${stop.title}") miniChallenge correctIndex ${stop.miniChallenge.correctIndex} out of bounds`,
        );
      }
    }
  }

  // Hard CI guard: prevent pre-1900 historical labels from displaying misleading >=1900 numeric years
  const PRE_1900_RE = /(?:1[5-9]th\s*c\.|1[5-9](?:–1[6-9])?\s*世纪|古代|Ancient|Pre-)/i;
  for (const s of styles) {
    if (PRE_1900_RE.test(s.yearLabel) && s.year >= 1900 && !s.displayYearShort) {
      errors.push(
        `[timeline-truth] Style "${s.id}" has pre-1900 yearLabel ("${s.yearLabel}") with numeric year ${s.year} but is missing displayYearShort`,
      );
    }
  }

  // Hard CI guard: global video ID uniqueness across styles & moves (with explicit reuse whitelist)
  const ALLOWED_SHARED_VIDEO_IDS = new Set([
    'yt:2yFUouzE7Yk', // Orisha Oshun Dance from Cuba: intentionally reused in style:orishas and move:rolls-orishas-popping/orishas
  ]);
  const videoOwners = new Map<string, string[]>();
  const registerVideo = (key: string, owner: string) => {
    const list = videoOwners.get(key) ?? [];
    list.push(owner);
    videoOwners.set(key, list);
  };
  for (const entry of styleVideoEntries) {
    if (entry.videos.bilibili?.bvid) {
      registerVideo(`bili:${entry.videos.bilibili.bvid}`, `style:${entry.styleId}`);
    }
    if (entry.videos.youtube?.videoId) {
      registerVideo(`yt:${entry.videos.youtube.videoId}`, `style:${entry.styleId}`);
    }
  }
  for (const m of moves) {
    for (const c of m.comparisons) {
      if (c.videos.bilibili?.bvid) {
        registerVideo(`bili:${c.videos.bilibili.bvid}`, `move:${m.id}/${c.styleId}`);
      }
      if (c.videos.youtube?.videoId) {
        registerVideo(`yt:${c.videos.youtube.videoId}`, `move:${m.id}/${c.styleId}`);
      }
    }
  }
  for (const [videoKey, owners] of videoOwners.entries()) {
    if (owners.length > 1 && !ALLOWED_SHARED_VIDEO_IDS.has(videoKey)) {
      errors.push(
        `[duplicate-video] Video "${videoKey}" is reused across multiple slots (${owners.join(', ')}) without whitelist approval`,
      );
    }
  }

  // Hard CI guard: pioneer photo assets must exist under public/
  for (const p of pioneers) {
    if (p.photo) {
      const relPhoto = p.photo.replace(/^\/+/, '');
      const fullPhoto = path.join(ROOT_DIR, 'public', relPhoto);
      if (!fs.existsSync(fullPhoto)) {
        errors.push(`[asset-missing] Pioneer "${p.id}" photo does not exist: public/${relPhoto}`);
      }
    }
  }

  // Hard CI guard: video clip endSec must be strictly greater than startSec when both are set
  const checkClipRange = (owner: string, clip?: { startSec?: number; endSec?: number }) => {
    if (
      clip &&
      clip.startSec !== undefined &&
      clip.endSec !== undefined &&
      clip.endSec <= clip.startSec
    ) {
      errors.push(`[video-range] ${owner} has endSec (${clip.endSec}) <= startSec (${clip.startSec})`);
    }
  };
  for (const entry of styleVideoEntries) {
    checkClipRange(`style:${entry.styleId}/bilibili`, entry.videos.bilibili);
    checkClipRange(`style:${entry.styleId}/youtube`, entry.videos.youtube);
  }
  for (const m of moves) {
    for (const c of m.comparisons) {
      checkClipRange(`move:${m.id}/${c.styleId}/bilibili`, c.videos.bilibili);
      checkClipRange(`move:${m.id}/${c.styleId}/youtube`, c.videos.youtube);
    }
  }

  if (errors.length > 0) {
    console.error(`\n❌ Dance Atlas data validation failed (${errors.length} error(s)):\n`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    console.error('');
    process.exit(1);
  }

  const payloadCore = {
    families,
    lanes: [...lanes].sort((a, b) => a.order - b.order),
    music,
    styles: mergedStyles,
    edges,
    moves,
    trails,
    sources,
    pioneers,
  };
  const contentHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(payloadCore))
    .digest('hex')
    .slice(0, 12);
  const atlasData: AtlasData = {
    ...payloadCore,
    generatedAt: `sha256:${contentHash}`,
  };

  // Merge optional English i18n overlay files under data/i18n/en*.yaml
  const enOverlay: AtlasEnOverlay = {};
  const i18nDir = path.join(DATA_DIR, 'i18n');
  let enFiles: string[] = [];
  if (fs.existsSync(i18nDir)) {
    enFiles = fs
      .readdirSync(i18nDir)
      .filter((f) => /^en.*\.ya?ml$/.test(f))
      .sort()
      .map((f) => path.join(i18nDir, f));
    for (const filePath of enFiles) {
      const rel = path.relative(ROOT_DIR, filePath);
      try {
        const rawParsed = readYamlFile(filePath);
        if (!rawParsed || typeof rawParsed !== 'object') continue;
        const checked = AtlasEnOverlaySchema.safeParse(rawParsed);
        if (!checked.success) {
          for (const issue of checked.error.issues) {
            console.error(`❌ [i18n-schema] ${rel} (${issue.path.join('.')}): ${issue.message}`);
          }
          process.exit(1);
        }
        const parsed = checked.data as AtlasEnOverlay;
        const mergeRecord = <K extends keyof AtlasEnOverlay>(key: K) => {
          const incoming = parsed[key];
          if (!incoming || typeof incoming !== 'object') return;
          enOverlay[key] = {
            ...(enOverlay[key] ?? {}),
            ...incoming,
          } as AtlasEnOverlay[K];
        };
        mergeRecord('families');
        mergeRecord('lanes');
        mergeRecord('music');
        mergeRecord('styles');
        mergeRecord('edges');
        mergeRecord('pioneers');
        mergeRecord('moves');
        mergeRecord('trails');
        mergeRecord('sources');
      } catch (e) {
        console.error(`❌ Failed reading i18n file ${rel}: ${(e as Error).message}`);
        process.exit(1);
      }
    }
  }

  // Hard CI guards: EN overlay key validity & 100% parity
  const i18nErrors: string[] = [];
  const checkOverlayParity = (
    section: keyof AtlasEnOverlay,
    expectedIds: Set<string>,
    requireFullCoverage: boolean,
  ) => {
    const map = (enOverlay[section] ?? {}) as Record<string, unknown>;
    for (const id of Object.keys(map)) {
      if (!expectedIds.has(id)) {
        i18nErrors.push(`[i18n-unknown-key] EN overlay "${section}" has unknown id "${id}"`);
      }
    }
    if (requireFullCoverage) {
      for (const id of expectedIds) {
        if (!(id in map)) {
          i18nErrors.push(`[i18n-missing] EN overlay "${section}" is missing id "${id}"`);
        }
      }
    }
  };
  checkOverlayParity('families', familyIds, false);
  checkOverlayParity('lanes', laneIds, false);
  checkOverlayParity('music', musicIds, false);
  checkOverlayParity('styles', styleIds, true);
  checkOverlayParity('edges', new Set(edges.map((e) => e.id)), true);
  checkOverlayParity('pioneers', pioneerIds, true);
  checkOverlayParity('moves', moveIds, true);
  checkOverlayParity('trails', new Set(trails.map((t) => t.id)), true);
  checkOverlayParity('sources', sourceIds, true);

  for (const s of styles) {
    const ov = enOverlay.styles?.[s.id];
    if (s.displayYearShort && !ov?.displayYearShort) {
      i18nErrors.push(
        `[i18n-timeline-truth] Style "${s.id}" defines displayYearShort ("${s.displayYearShort}") but EN overlay is missing displayYearShort`,
      );
    }
  }

  const CJK_RE = /[\u4e00-\u9fff]/;
  for (const p of pioneers) {
    const ov = enOverlay.pioneers?.[p.id];
    const eraEn = ov?.era ?? p.era;
    const cityEn = ov?.city ?? p.city;
    if (CJK_RE.test(eraEn)) {
      i18nErrors.push(`[i18n-cjk] EN pioneer "${p.id}" era still contains CJK: "${eraEn}"`);
    }
    if (CJK_RE.test(cityEn)) {
      i18nErrors.push(`[i18n-cjk] EN pioneer "${p.id}" city still contains CJK: "${cityEn}"`);
    }
  }
  for (const m of moves) {
    const ov = enOverlay.moves?.[m.id];
    if (ov?.comparisons) {
      const expected = new Set(m.comparisons.map((c) => c.styleId));
      for (const sid of Object.keys(ov.comparisons)) {
        if (!expected.has(sid)) {
          i18nErrors.push(`[i18n-unknown-key] EN move "${m.id}" comparisons has unknown styleId "${sid}"`);
        }
      }
      for (const sid of expected) {
        if (!(sid in ov.comparisons)) {
          i18nErrors.push(`[i18n-missing] EN move "${m.id}" comparisons missing styleId "${sid}"`);
        }
      }
    }
  }
  for (const tr of trails) {
    const ov = enOverlay.trails?.[tr.id];
    if (ov?.stops) {
      if (ov.stops.length !== tr.stops.length) {
        i18nErrors.push(
          `[i18n-length] EN trail "${tr.id}" stops length (${ov.stops.length}) != ZH (${tr.stops.length})`,
        );
      } else {
        for (let i = 0; i < tr.stops.length; i++) {
          const zOpt = tr.stops[i].miniChallenge?.options.length;
          const eOpt = ov.stops[i].miniChallenge?.options.length;
          if (zOpt !== undefined && eOpt !== undefined && zOpt !== eOpt) {
            i18nErrors.push(
              `[i18n-length] EN trail "${tr.id}" stop[${i}] miniChallenge options length (${eOpt}) != ZH (${zOpt})`,
            );
          }
        }
      }
    }
  }

  if (i18nErrors.length > 0) {
    console.error(`\n❌ Dance Atlas EN overlay validation failed (${i18nErrors.length} error(s)):\n`);
    for (const err of i18nErrors) {
      console.error(`  - ${err}`);
    }
    console.error('');
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(atlasData, null, 2), 'utf8');
  fs.writeFileSync(OUT_EN_FILE, JSON.stringify(enOverlay, null, 2), 'utf8');

  console.log('✅ Dance Atlas data validation passed!');
  console.log(
    `   families: ${families.length} | lanes: ${lanes.length} | music: ${music.length} | styles: ${styles.length}`,
  );
  console.log(
    `   edges: ${edges.length} | moves: ${moves.length} | trails: ${trails.length} | sources: ${sources.length} | pioneers: ${pioneers.length} | style-videos: ${styleVideoEntries.length}`,
  );
  console.log(
    `   i18n-en files: ${enFiles.length} (styles: ${Object.keys(enOverlay.styles ?? {}).length}, edges: ${Object.keys(enOverlay.edges ?? {}).length}, pioneers: ${Object.keys(enOverlay.pioneers ?? {}).length}, moves: ${Object.keys(enOverlay.moves ?? {}).length})`,
  );
  console.log(`   wrote -> ${path.relative(ROOT_DIR, OUT_FILE)} & ${path.relative(ROOT_DIR, OUT_EN_FILE)}`);
}

main();
