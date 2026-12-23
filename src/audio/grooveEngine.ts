import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { GroovePresetId } from '../types/atlas';

export type { GroovePresetId };

export interface GroovePresetMeta {
  id: GroovePresetId;
  name: string;
  enName: string;
  defaultBpm: number;
  bpmRange: [number, number];
  steps: number; // 16
  accentSteps: number[]; // 0-indexed key accents in 16-step bar
  description: string;
  enDescription: string;
  accentLabel: string;
  enAccentLabel: string;
  color: string;
}

export const GROOVE_PRESETS: Record<GroovePresetId, GroovePresetMeta> = {
  'salsa-clave': {
    id: 'salsa-clave',
    name: 'Salsa 2-3 Son Clave',
    enName: 'Son Clave · Tumbao',
    defaultBpm: 108,
    bpmRange: [80, 132],
    steps: 16,
    accentSteps: [2, 4, 8, 11, 14],
    description: '经典的 2-3 Son Clave 响木骨架叠合温和的 Conga Tumbao 脉冲，前松后紧的切分呼吸。',
    enDescription: 'Classic 2-3 Son Clave woodblock spine layered over a warm Conga Tumbao pulse—relaxed up front, tightly syncopated behind.',
    accentLabel: '2-3 响木重拍（Clave）',
    enAccentLabel: '2-3 Son Clave accents',
    color: '#E8B04B',
  },
  'rumba-guaguanco': {
    id: 'rumba-guaguanco',
    name: 'Rumba Guaguancó',
    enName: 'Rumba Clave · Congas',
    defaultBpm: 98,
    bpmRange: [76, 124],
    steps: 16,
    accentSteps: [2, 4, 8, 11, 15],
    description: '非洲古巴伦巴 Clave 叠合木质 Palitos 与开放/拍击 Conga 对话，第 15 步后推带来浓烈拉扯感。',
    enDescription: 'Afro-Cuban rumba clave interlocking woody palitos with open/slap conga dialogue; the pushed step 15 adds unmistakable tension.',
    accentLabel: 'Rumba Clave 延迟切分',
    enAccentLabel: 'Rumba clave delayed push',
    color: '#63C08A',
  },
  'funk-one': {
    id: 'funk-one',
    name: 'Funk · On The One',
    enName: 'James Brown · The One',
    defaultBpm: 108,
    bpmRange: [84, 130],
    steps: 16,
    accentSteps: [0, 4, 10, 12],
    description: '重炮底鼓与电贝斯在第 1 拍（Step 0）猛烈砸下，军鼓锁死 2、4 拍，紧致十六分踩镲推动卡点。',
    enDescription: 'Heavy kick and electric bass slam straight down on Beat 1 (step 0), snare locks 2 & 4, and tight 16th hi-hats drive every hit.',
    accentLabel: '重砸第 1 拍（On The One）',
    enAccentLabel: 'Heavy downbeat on The One',
    color: '#F07A45',
  },
  'hiphop-boombap': {
    id: 'hiphop-boombap',
    name: 'Hip-hop Boom-Bap',
    enName: '90s East Coast Pocket',
    defaultBpm: 92,
    bpmRange: [72, 116],
    steps: 16,
    accentSteps: [0, 4, 7, 10, 12],
    description: '松弛厚重的 Boom-Bap 底鼓（0/7/10）与清脆军鼓（4/12），带着街头摇摆感的律动口袋。',
    enDescription: 'Loose, weighty boom-bap kicks (0/7/10) and crisp backbeat snares (4/12) tucked into a swung street groove pocket.',
    accentLabel: '切分底鼓与 2/4 军鼓',
    enAccentLabel: 'Syncopated kick & 2/4 snare',
    color: '#E65A82',
  },
  'house-4floor': {
    id: 'house-4floor',
    name: 'House 四四拍',
    enName: 'Four-on-the-Floor',
    defaultBpm: 122,
    bpmRange: [110, 136],
    steps: 16,
    accentSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    description: '标志性四四拍底鼓每拍稳推，反拍开镲（2/6/10/14）点燃地板弹力，轻拍手点亮 2、4 拍。',
    enDescription: 'Iconic four-on-the-floor kick driving every quarter note, offbeat open hi-hats (2/6/10/14) lifting the floor, and claps on 2 & 4.',
    accentLabel: '四拍底鼓 + 反拍开镲',
    enAccentLabel: '4/4 kick + offbeat open hat',
    color: '#AA8CF5',
  },
  'swing-lindy': {
    id: 'swing-lindy',
    name: 'Swing / Lindy 摇摆',
    enName: 'Ride Cymbal · Walking Bass',
    defaultBpm: 132,
    bpmRange: [100, 170],
    steps: 16,
    accentSteps: [0, 4, 7, 8, 12, 15],
    description: '三连音摇摆感觉的叮叮镲（Spang-a-lang）配合低音贝斯步行线，轻盈上扬的舞厅推进感。',
    enDescription: 'Triplet-swung ride cymbal ("spang-a-lang") paired with a walking upright bassline for buoyant, upward ballroom momentum.',
    accentLabel: '摇摆叮叮镲 + 步行贝斯',
    enAccentLabel: 'Swung ride + walking bass',
    color: '#D9A84E',
  },
};

export interface GroovePlayerState {
  isPlaying: boolean;
  activePreset: GroovePresetId | null;
  bpm: number;
  play: (presetId: GroovePresetId, customBpm?: number) => void;
  stop: () => void;
  toggle: (presetId: GroovePresetId, customBpm?: number) => void;
  setBpm: (bpm: number) => void;
}

// ---------- High-frequency step store (avoids re-rendering AppContent every 16th note) ----------
let currentGrooveStep = -1;
const stepListeners = new Set<() => void>();

function emitGrooveStep(nextStep: number): void {
  if (currentGrooveStep === nextStep) return;
  currentGrooveStep = nextStep;
  stepListeners.forEach((fn) => fn());
}

function subscribeGrooveStep(listener: () => void): () => void {
  stepListeners.add(listener);
  return () => {
    stepListeners.delete(listener);
  };
}

function getGrooveStep(): number {
  return currentGrooveStep;
}

export function useGrooveStep(): number {
  return useSyncExternalStore(subscribeGrooveStep, getGrooveStep, getGrooveStep);
}

// ---------- Module-level Web Audio singleton ----------
let sharedCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
    const bufferSize = sharedCtx.sampleRate * 1.0;
    noiseBuffer = sharedCtx.createBuffer(1, bufferSize, sharedCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {
      // Ignore autoplay errors gracefully
    });
  }
  return sharedCtx;
}

function suspendAudioContext(): void {
  if (sharedCtx && sharedCtx.state === 'running') {
    sharedCtx.suspend().catch(() => {
      // Ignore suspend errors
    });
  }
}

function playKick(
  ctx: AudioContext,
  time: number,
  freqStart = 148,
  freqEnd = 42,
  gainAmount = 0.72,
  decay = 0.22
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, time);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), time + decay * 0.65);

  gain.gain.setValueAtTime(gainAmount, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + decay + 0.02);
}

function playSnare(ctx: AudioContext, time: number, gainAmount = 0.42, crispFreq = 1600) {
  if (noiseBuffer) {
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(crispFreq, time);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainAmount, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(time);
    noise.stop(time + 0.16);
  }

  const body = ctx.createOscillator();
  const bGain = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(195, time);
  body.frequency.exponentialRampToValueAtTime(92, time + 0.08);
  bGain.gain.setValueAtTime(gainAmount * 0.6, time);
  bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

  body.connect(bGain);
  bGain.connect(ctx.destination);
  body.start(time);
  body.stop(time + 0.11);
}

function playClap(ctx: AudioContext, time: number, gainAmount = 0.3) {
  if (!noiseBuffer) return;
  const offsets = [0, 0.011, 0.022];
  offsets.forEach((off, idx) => {
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1200 + idx * 140, time + off);
    bp.Q.setValueAtTime(1.8, time + off);

    const gain = ctx.createGain();
    const tail = idx === offsets.length - 1 ? 0.12 : 0.03;
    gain.gain.setValueAtTime(gainAmount * (idx === 2 ? 1 : 0.65), time + off);
    gain.gain.exponentialRampToValueAtTime(0.001, time + off + tail);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(time + off);
    noise.stop(time + off + tail + 0.02);
  });
}

function playHat(ctx: AudioContext, time: number, gainAmount = 0.16, open = false) {
  if (!noiseBuffer) return;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(open ? 6200 : 7800, time);

  const gain = ctx.createGain();
  const decay = open ? 0.22 : 0.042;
  gain.gain.setValueAtTime(gainAmount, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  noise.connect(hp);
  hp.connect(gain);
  gain.connect(ctx.destination);
  noise.start(time);
  noise.stop(time + decay + 0.02);
}

function playWoodblock(
  ctx: AudioContext,
  time: number,
  freq = 1650,
  gainAmount = 0.34,
  decay = 0.075
) {
  const osc = ctx.createOscillator();
  const over = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.94, time + decay);

  over.type = 'sine';
  over.frequency.setValueAtTime(freq * 1.48, time);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq * 1.1, time);
  filter.Q.setValueAtTime(2.6, time);

  gain.gain.setValueAtTime(gainAmount, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  osc.connect(filter);
  over.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(time);
  over.start(time);
  osc.stop(time + decay + 0.02);
  over.stop(time + decay + 0.02);
}

function playConga(
  ctx: AudioContext,
  time: number,
  freq = 210,
  gainAmount = 0.32,
  decay = 0.16,
  slap = false
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.24, time);
  osc.frequency.exponentialRampToValueAtTime(freq, time + 0.04);

  gain.gain.setValueAtTime(gainAmount, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + decay + 0.02);

  if (slap && noiseBuffer) {
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, time);
    bp.Q.setValueAtTime(2.2, time);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(gainAmount * 0.45, time);
    sGain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    noise.connect(bp);
    bp.connect(sGain);
    sGain.connect(ctx.destination);
    noise.start(time);
    noise.stop(time + 0.06);
  }
}

function playRide(ctx: AudioContext, time: number, gainAmount = 0.18, accented = false) {
  if (!noiseBuffer) return;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(accented ? 7600 : 6800, time);
  bp.Q.setValueAtTime(1.5, time);

  const decay = accented ? 0.24 : 0.11;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(accented ? gainAmount * 1.35 : gainAmount * 0.85, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  noise.connect(bp);
  bp.connect(gain);
  gain.connect(ctx.destination);
  noise.start(time);
  noise.stop(time + decay + 0.02);

  const ping = ctx.createOscillator();
  const pGain = ctx.createGain();
  ping.type = 'triangle';
  ping.frequency.setValueAtTime(accented ? 3120 : 2840, time);
  pGain.gain.setValueAtTime(accented ? 0.032 : 0.016, time);
  pGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.09);

  ping.connect(pGain);
  pGain.connect(ctx.destination);
  ping.start(time);
  ping.stop(time + 0.11);
}

function playBass(ctx: AudioContext, time: number, freq: number, gainAmount = 0.26, decay = 0.24) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq * 4.2, time);
  filter.frequency.exponentialRampToValueAtTime(freq * 1.3, time + decay * 0.7);

  gain.gain.setValueAtTime(gainAmount, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + decay + 0.02);
}

function triggerGrooveStep(
  ctx: AudioContext,
  preset: GroovePresetId,
  step: number,
  scheduledTime: number,
) {
  const t = scheduledTime;

  switch (preset) {
    case 'salsa-clave': {
      // 2-3 Son Clave woodblock
      if (step === 2 || step === 4 || step === 8 || step === 11 || step === 14) {
        playWoodblock(ctx, t, step === 8 ? 1980 : 1780, step === 8 || step === 2 ? 0.36 : 0.29, 0.075);
      }
      // Conga Tumbao pulse
      if (step === 0 || step === 8) playConga(ctx, t, 185, 0.18, 0.12, false);
      if (step === 3 || step === 11) playConga(ctx, t, 290, 0.28, 0.09, true);
      if (step === 6 || step === 7 || step === 14 || step === 15) {
        playConga(ctx, t, step % 2 === 0 ? 196 : 225, 0.25, 0.18, false);
      }
      // Soft shaker pulse
      if (step % 2 === 0) playHat(ctx, t, step % 4 === 0 ? 0.065 : 0.04, false);
      break;
    }

    case 'rumba-guaguanco': {
      // Rumba clave (2-3 feel with pushed step 15)
      if (step === 2 || step === 4 || step === 8 || step === 11 || step === 15) {
        playWoodblock(ctx, t, 1620, step === 15 || step === 8 ? 0.36 : 0.28, 0.07);
      }
      // Woody palitos / cáscara
      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 12 || step === 14) {
        playWoodblock(ctx, t, 2460, 0.11, 0.036);
      }
      // Open & slap conga conversation
      if (step === 0) playConga(ctx, t, 162, 0.28, 0.18, false);
      if (step === 5 || step === 13) playConga(ctx, t, 278, 0.31, 0.09, true);
      if (step === 7 || step === 15) playConga(ctx, t, 206, 0.27, 0.22, false);
      if (step === 10) playConga(ctx, t, 174, 0.24, 0.14, false);
      break;
    }

    case 'funk-one': {
      // Heavy "On The One"
      if (step === 0) {
        playKick(ctx, t, 165, 38, 0.85, 0.28);
        playBass(ctx, t, 65.4, 0.34, 0.28); // C2
      } else if (step === 6 || step === 10) {
        playKick(ctx, t, 145, 44, 0.56, 0.19);
      }
      if (step === 3) playBass(ctx, t, 77.8, 0.19, 0.14); // Eb2
      if (step === 10) playBass(ctx, t, 87.3, 0.2, 0.15); // F2
      if (step === 14) playBass(ctx, t, 98.0, 0.21, 0.15); // G2
      if (step === 4 || step === 12) playSnare(ctx, t, 0.48, 1750);
      // Tight 16th hi-hats with pocket accents
      const hatGain = step === 0 || step === 4 || step === 8 || step === 12 ? 0.14 : step % 2 === 0 ? 0.095 : 0.055;
      playHat(ctx, t, hatGain, step === 14);
      break;
    }

    case 'hiphop-boombap': {
      if (step === 0) playKick(ctx, t, 152, 39, 0.82, 0.26);
      if (step === 7 || step === 10) playKick(ctx, t, 140, 42, 0.64, 0.21);
      if (step === 4 || step === 12) playSnare(ctx, t, 0.52, 1300);
      if (step % 2 === 0) {
        const accent = step % 4 === 0 ? 0.12 : 0.085;
        playHat(ctx, t, accent, false);
      }
      if (step === 15) playHat(ctx, t, 0.055, false);
      break;
    }

    case 'house-4floor': {
      if (step === 0 || step === 4 || step === 8 || step === 12) {
        playKick(ctx, t, 140, 45, 0.78, 0.21);
      }
      if (step === 2 || step === 6 || step === 10 || step === 14) {
        playHat(ctx, t, 0.17, true);
      } else if (step % 2 === 1) {
        playHat(ctx, t, 0.045, false);
      }
      if (step === 4 || step === 12) {
        playClap(ctx, t, 0.28);
      }
      break;
    }

    case 'swing-lindy': {
      // Swing ride pattern (triplets feel across 0, 4, 7, 8, 12, 15)
      if (step === 0 || step === 4 || step === 8 || step === 12) {
        playRide(ctx, t, 0.18, step === 0 || step === 8);
      }
      if (step === 7 || step === 15) {
        playRide(ctx, t, 0.125, false);
      }
      // Crisp hi-hat chick on 2 & 4
      if (step === 4 || step === 12) {
        playHat(ctx, t, 0.13, false);
      }
      // Walking upright bass
      const bassNotes: Record<number, number> = {
        0: 65.4, // C2
        4: 82.4, // E2
        8: 98.0, // G2
        12: 87.3, // F2
      };
      const note = bassNotes[step];
      if (note) {
        playBass(ctx, t, note, 0.22, 0.26);
        playKick(ctx, t, 98, 46, 0.26, 0.16);
      }
      break;
    }
  }
}

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.09;

export function useGroovePlayer(): GroovePlayerState {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activePreset, setActivePreset] = useState<GroovePresetId | null>(null);
  const [bpm, setBpmState] = useState(108);

  const timerRef = useRef<number | null>(null);
  const uiTimersRef = useRef<number[]>([]);
  const playingRef = useRef(false);
  const playGenRef = useRef(0);
  const presetRef = useRef<GroovePresetId | null>(null);
  const bpmRef = useRef(108);
  const stepRef = useRef(0);
  const nextStepTimeRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (uiTimersRef.current.length > 0) {
      for (const id of uiTimersRef.current) window.clearTimeout(id);
      uiTimersRef.current = [];
    }
  }, []);

  const stop = useCallback(() => {
    playGenRef.current += 1;
    clearTimers();
    playingRef.current = false;
    presetRef.current = null;
    stepRef.current = 0;
    setIsPlaying(false);
    setActivePreset(null);
    emitGrooveStep(-1);
    const gen = playGenRef.current;
    window.setTimeout(() => {
      if (playGenRef.current === gen && !playingRef.current) {
        suspendAudioContext();
      }
    }, 60);
  }, [clearTimers]);

  const schedulerTick = useCallback((gen: number) => {
    if (!playingRef.current || !presetRef.current || playGenRef.current !== gen) return;
    const ctx = ensureAudioContext();
    const preset = presetRef.current;
    if (!ctx) return;

    // Guard against tab-background jumps so we never fire a burst of catch-up notes
    if (nextStepTimeRef.current < ctx.currentTime - 0.15) {
      nextStepTimeRef.current = ctx.currentTime + 0.02;
    }

    while (nextStepTimeRef.current < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const step = stepRef.current;
      const scheduledTime = nextStepTimeRef.current;
      triggerGrooveStep(ctx, preset, step, scheduledTime);

      const delayMs = Math.max(0, (scheduledTime - ctx.currentTime) * 1000);
      const uiTimer = window.setTimeout(() => {
        if (playingRef.current && playGenRef.current === gen) {
          emitGrooveStep(step);
        }
        uiTimersRef.current = uiTimersRef.current.filter((id) => id !== uiTimer);
      }, delayMs);
      uiTimersRef.current.push(uiTimer);

      // Preserve slight swing feel for swing-lindy & hiphop-boombap on odd steps
      const baseSec = 60 / bpmRef.current / 4;
      let factor = 1;
      if (preset === 'swing-lindy') {
        factor = step % 2 === 0 ? 1.24 : 0.76;
      } else if (preset === 'hiphop-boombap') {
        factor = step % 2 === 0 ? 1.12 : 0.88;
      }
      nextStepTimeRef.current += Math.max(0.045, baseSec * factor);
      stepRef.current = (step + 1) % 16;
    }
  }, []);

  const play = useCallback(
    (presetId: GroovePresetId, customBpm?: number) => {
      playGenRef.current += 1;
      const gen = playGenRef.current;
      clearTimers();

      const meta = GROOVE_PRESETS[presetId];
      const nextBpm = customBpm ?? meta.defaultBpm;
      const clampedBpm = Math.max(meta.bpmRange[0], Math.min(meta.bpmRange[1], Math.round(nextBpm)));

      const ctx = ensureAudioContext();
      if (!ctx) return;

      presetRef.current = presetId;
      bpmRef.current = clampedBpm;
      stepRef.current = 0;
      nextStepTimeRef.current = ctx.currentTime + 0.02;
      playingRef.current = true;

      setActivePreset(presetId);
      setBpmState(clampedBpm);
      setIsPlaying(true);

      schedulerTick(gen);
      timerRef.current = window.setInterval(() => schedulerTick(gen), LOOKAHEAD_MS);
    },
    [clearTimers, schedulerTick],
  );

  const toggle = useCallback(
    (presetId: GroovePresetId, customBpm?: number) => {
      if (playingRef.current && presetRef.current === presetId) {
        stop();
      } else {
        play(presetId, customBpm);
      }
    },
    [play, stop],
  );

  const setBpm = useCallback((nextBpm: number) => {
    const preset = presetRef.current;
    const range = preset ? GROOVE_PRESETS[preset].bpmRange : [60, 180];
    const clamped = Math.max(range[0], Math.min(range[1], Math.round(nextBpm)));
    bpmRef.current = clamped;
    setBpmState(clamped);
  }, []);

  useEffect(() => {
    return () => {
      playGenRef.current += 1;
      clearTimers();
      playingRef.current = false;
      emitGrooveStep(-1);
      suspendAudioContext();
    };
  }, [clearTimers]);

  return useMemo(
    () => ({
      isPlaying,
      activePreset,
      bpm,
      play,
      stop,
      toggle,
      setBpm,
    }),
    [isPlaying, activePreset, bpm, play, stop, toggle, setBpm],
  );
}
