import fs from 'node:fs';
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

const SourceRefSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  author: z.string().min(1),
  year: z.union([z.string(), z.number()]),
  kind: z.enum(['book', 'documentary', 'oral-history', 'article']),
  publisher: z.string().optional(),
  isbn: z.string().optional(),
  url: z.string().optional(),
  note: z.string().optional(),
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

  if (errors.length > 0) {
    console.error(`\n❌ Dance Atlas data validation failed (${errors.length} error(s)):\n`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    console.error('');
    process.exit(1);
  }

  const atlasData: AtlasData = {
    families,
    lanes: [...lanes].sort((a, b) => a.order - b.order),
    music,
    styles: mergedStyles,
    edges,
    moves,
    trails,
    sources,
    pioneers,
    generatedAt: new Date().toISOString(),
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(atlasData, null, 2), 'utf8');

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
        const parsed = readYamlFile(filePath) as AtlasEnOverlay | null;
        if (!parsed || typeof parsed !== 'object') continue;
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
