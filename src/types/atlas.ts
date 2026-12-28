export interface Family {
  id: string;
  name: string;
  en: string;
  color: string;
  description?: string;
}

export interface Lane {
  id: string;
  order: number;
  cn: string;
  en: string;
}

export type GroovePresetId =
  | "salsa-clave"
  | "funk-one"
  | "hiphop-boombap"
  | "house-4floor"
  | "rumba-guaguanco"
  | "swing-lindy"
  | "bachata-martillo";

export interface MusicBar {
  id: string;
  track: number;
  from: number;
  to: number;
  title: string;
  color: string;
  bpmRange: [number, number];
  rhythmSignature: string;
  groovePreset?: GroovePresetId;
  description: string;
}

export type SoloOrPartner = "solo" | "partner" | "both" | "group";

export type DanceSetting =
  | "street"
  | "club"
  | "social"
  | "stage"
  | "sacred-folk"
  | "competition"
  | "industry";

export type GeoRegion =
  | "north-america"
  | "caribbean"
  | "south-america"
  | "africa"
  | "europe"
  | "east-asia";

export interface StyleGeo {
  lat: number;
  lng: number;
  city: string;
  country: string;
  region: GeoRegion;
  venue?: string;
  clusterId: string;
}

export type PioneerCategory = 'dancer' | 'musician' | 'dj' | 'architect';

export interface PioneerProfile {
  id: string;
  name: string;
  cnName?: string;
  category?: PioneerCategory;
  era: string;
  city: string;
  role: string;
  bio: string;
  styleIds: string[];
  signatureNote?: string;
  photo?: string;
  photoCredit?: string;
}

export interface StyleVideoSet {
  bilibili?: VideoClipBili;
  youtube?: VideoClipYt;
  searchQueryBili: string;
  searchQueryYt: string;
  caption?: string;
}

export interface StyleNode {
  id: string;
  lane: string;
  track: number;
  year: number;
  yearLabel: string;
  displayYearShort?: string;
  title: string;
  subtitle: string;
  family: string;
  soloOrPartner: SoloOrPartner;
  setting: DanceSetting;
  summary: string;
  deepDive?: string;
  pioneers?: string[];
  pioneerIds?: string[];
  geo?: StyleGeo;
  videos?: StyleVideoSet;
  musicIds: string[];
  sourceIds?: string[];
  controversy?: string;
}

export type EvidenceLevel =
  | "documented"
  | "scholarly_framework"
  | "comparative_note";

export type EdgeKind =
  | "lineage"
  | "influence"
  | "move_dna"
  | "venue_overlap"
  | "contrast"
  | "terminology";

export interface Edge {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  evidenceLevel: EvidenceLevel;
  note: string;
  sourceIds?: string[];
}

export type VideoStatus = "candidate" | "verified";

export interface VideoClipBili {
  bvid: string;
  title: string;
  startSec?: number;
  status: VideoStatus;
}

export interface VideoClipYt {
  videoId: string;
  title: string;
  startSec?: number;
  endSec?: number;
  status: VideoStatus;
}

export interface MoveComparison {
  styleId: string;
  styleLabel: string;
  accentCue: string;
  bodyMechanics: string;
  musicality: string;
  videos: {
    bilibili?: VideoClipBili;
    youtube?: VideoClipYt;
    searchQueryBili: string;
    searchQueryYt: string;
  };
}

export type MoveCategory =
  | "footwork"
  | "isolation-wave"
  | "groove-rhythm"
  | "history-contrast";

export interface MoveMashupChapter {
  timeSec: number;
  label: string;
  enLabel?: string;
  styleId?: string;
}

export interface MoveMashupVideo {
  durationLabel?: string;
  localSrc?: string;
  bilibili?: VideoClipBili;
  youtube?: VideoClipYt;
  chapters?: MoveMashupChapter[];
}

export interface MoveDNA {
  id: string;
  title: string;
  enTitle: string;
  category: MoveCategory;
  evidenceLevel: EvidenceLevel;
  evidenceNote?: string;
  tagline: string;
  beginnerSummary: string;
  veteranInsight: string;
  styleIds: string[];
  groovePresets?: GroovePresetId[];
  sourceIds?: string[];
  mashupVideo?: MoveMashupVideo;
  comparisons: MoveComparison[];
}

export interface MiniChallenge {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TrailStop {
  title: string;
  focusStyleIds: string[];
  focusMoveId?: string;
  groovePreset?: GroovePresetId;
  narrative: string;
  miniChallenge?: MiniChallenge;
}

export type TrailAudience = "beginner" | "crossover" | "veteran";

export interface Trail {
  id: string;
  title: string;
  audience: TrailAudience;
  durationMin: number;
  stampTitle: string;
  stampCode: string;
  intro: string;
  stops: TrailStop[];
}

export type SourceKind = "book" | "documentary" | "oral-history" | "article";

export interface SourceRef {
  id: string;
  title: string;
  author: string;
  year: string | number;
  kind: SourceKind;
  publisher?: string;
  isbn?: string;
  url?: string;
  note?: string;
}

export interface AtlasData {
  families: Family[];
  lanes: Lane[];
  music: MusicBar[];
  styles: StyleNode[];
  edges: Edge[];
  moves: MoveDNA[];
  trails: Trail[];
  sources: SourceRef[];
  pioneers: PioneerProfile[];
  generatedAt: string;
}
