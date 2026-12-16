import { prepareNativeAudioCapture } from './platform-bridge';

export const ACOUSTIC_METER_LABEL =
  'Chromatic Pitch Tuner + Relative Sound Level (Uncalibrated dB)';

export type AcousticNoiseZone =
  | 'Quiet Library'
  | 'Study / Conversation'
  | 'Busy Room / Traffic'
  | 'Loud — Hearing Caution';

export interface AcousticReading {
  dbSpl: number;
  dbPeak: number;
  dbAvg: number;
  noiseZone: AcousticNoiseZone;
  hasPitch: boolean;
  frequencyHz: number | null;
  noteName: string | null;
  octave: number | null;
  midiNote: number | null;
  cents: number;
  inTune: boolean;
  clarity: number;
  satbRange: string | null;
  referenceA4: number;
}

export interface ReferencePitchPreset {
  id: string;
  label: string;
  note: string;
  hz: number;
  voicePart: string;
}

export const REFERENCE_PITCH_PRESETS: readonly ReferencePitchPreset[] = [
  { id: 'c2', label: 'C2 · Low Bass', note: 'C2', hz: 65.41, voicePart: 'Piano Bass / Low C' },
  { id: 'g2', label: 'G2 · Bass', note: 'G2', hz: 98.0, voicePart: 'Bass Section' },
  { id: 'c3', label: 'C3 · Tenor Low', note: 'C3', hz: 130.81, voicePart: 'Bass / Tenor' },
  { id: 'f3', label: 'F3 · Baritone', note: 'F3', hz: 174.61, voicePart: 'Tenor / Alto' },
  { id: 'a3', label: 'A3 · Tenor', note: 'A3', hz: 220.0, voicePart: 'Tenor / Alto' },
  { id: 'c4', label: 'C4 · Middle C', note: 'C4', hz: 261.63, voicePart: 'Middle C Anchor' },
  { id: 'e4', label: 'E4 · Alto', note: 'E4', hz: 329.63, voicePart: 'Alto / Soprano' },
  { id: 'g4', label: 'G4 · Treble', note: 'G4', hz: 392.0, voicePart: 'Soprano / Violin' },
  { id: 'a4', label: 'A4 · Concert 440', note: 'A4', hz: 440.0, voicePart: 'Concert Tuning' },
  { id: 'c5', label: 'C5 · High C', note: 'C5', hz: 523.25, voicePart: 'Soprano Treble' },
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function classifyNoiseZone(dbSpl: number): AcousticNoiseZone {
  if (dbSpl < 46) return 'Quiet Library';
  if (dbSpl < 66) return 'Study / Conversation';
  if (dbSpl < 84) return 'Busy Room / Traffic';
  return 'Loud — Hearing Caution';
}

export function classifySatbRange(midiNote: number): string {
  if (midiNote < 36) return 'Piano Sub-Bass';
  if (midiNote <= 59) return 'Bass (E2–E4)';
  if (midiNote <= 69) return 'Tenor / Alto';
  if (midiNote <= 84) return 'Soprano (C4–C6)';
  return 'Piano Treble';
}

/**
 * YIN-style Cumulative Mean Normalized Difference Function pitch detector
 * across 27.5 Hz (A0) .. 4186 Hz (C8) with parabolic sub-sample interpolation.
 */
export function detectPitchYin(
  buf: Float32Array,
  sampleRate: number,
  rmsThreshold = 0.008
): { hz: number | null; clarity: number } {
  const n = buf.length;
  let sqSum = 0;
  for (let i = 0; i < n; i++) {
    sqSum += buf[i] * buf[i];
  }
  const rms = Math.sqrt(sqSum / n);
  if (rms < rmsThreshold) return { hz: null, clarity: 0 };

  const half = Math.floor(n / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / 4186));
  const maxTau = Math.min(half - 2, Math.ceil(sampleRate / 27.5));
  if (maxTau <= minTau + 2) return { hz: null, clarity: 0 };

  const diff = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let acc = 0;
    for (let i = 0; i < half; i++) {
      const d = buf[i] - buf[i + tau];
      acc += d * d;
    }
    diff[tau] = acc;
  }

  // Cumulative mean normalized difference
  const cmndf = new Float32Array(maxTau + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Absolute threshold search (first dip below 0.14, else global min below 0.30)
  const threshold = 0.14;
  let bestTau = -1;
  for (let tau = minTau; tau < maxTau; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 < maxTau && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    let minVal = 0.32;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
  }

  if (bestTau <= 1 || bestTau >= maxTau) {
    return { hz: null, clarity: 0 };
  }

  // Parabolic interpolation around bestTau
  const x0 = cmndf[bestTau - 1];
  const x1 = cmndf[bestTau];
  const x2 = cmndf[bestTau + 1];
  const denom = 2 * (2 * x1 - x2 - x0);
  const shift = Math.abs(denom) > 1e-9 ? (x2 - x0) / denom : 0;
  const refinedTau = Math.max(minTau, bestTau + Math.max(-0.5, Math.min(0.5, shift)));
  const hz = sampleRate / refinedTau;
  if (!Number.isFinite(hz) || hz < 27.5 || hz > 4186.5) {
    return { hz: null, clarity: 0 };
  }

  const clarity = Math.max(0, Math.min(1, 1 - x1));
  return { hz, clarity };
}

export function mapFrequencyToNote(
  hz: number,
  referenceA4 = 440
): { noteName: string; octave: number; midiNote: number; cents: number; satbRange: string } {
  const midiFloat = 12 * Math.log2(hz / referenceA4) + 69;
  const midiNote = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midiNote) * 100);
  const noteName = NOTE_NAMES[((midiNote % 12) + 12) % 12];
  const octave = Math.floor(midiNote / 12) - 1;
  return {
    noteName,
    octave,
    midiNote,
    cents,
    satbRange: classifySatbRange(midiNote),
  };
}

let refAudioCtx: AudioContext | null = null;

export function playReferenceTone(freqHz: number, durationMs = 1100): void {
  if (typeof window === 'undefined' || !Number.isFinite(freqHz) || freqHz <= 0) return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  refAudioCtx ||= new AudioCtx();
  const ctx = refAudioCtx;
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }

  const now = ctx.currentTime;
  const dur = Math.max(0.15, durationMs / 1000);

  const oscMain = ctx.createOscillator();
  const oscWarm = ctx.createOscillator();
  const gain = ctx.createGain();
  const subGain = ctx.createGain();

  oscMain.type = 'sine';
  oscMain.frequency.setValueAtTime(freqHz, now);

  oscWarm.type = 'triangle';
  oscWarm.frequency.setValueAtTime(freqHz, now);
  subGain.gain.setValueAtTime(0.28, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.03);
  gain.gain.setValueAtTime(0.2, now + Math.max(0.05, dur - 0.14));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  oscMain.connect(gain);
  oscWarm.connect(subGain);
  subGain.connect(gain);
  gain.connect(ctx.destination);

  oscMain.start(now);
  oscWarm.start(now);
  oscMain.stop(now + dur + 0.02);
  oscWarm.stop(now + dur + 0.02);
}

export async function startAcousticAnalyzer(
  onReading: (r: AcousticReading) => void,
  options?: { referenceA4?: number }
): Promise<{
  stop: () => void;
  setReferenceA4: (hz: number) => void;
  resetPeak: () => void;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone API unavailable in this browser.');
  }

  prepareNativeAudioCapture();

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Web Audio AudioContext is unavailable.');
  }

  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.25;
  source.connect(analyser);

  const timeBuf = new Float32Array(analyser.fftSize);
  let refA4 = options?.referenceA4 ?? 440;
  let dbPeak = 20;
  let dbSum = 0;
  let dbSamples = 0;
  let stopped = false;
  let rafId = 0;
  let lastEmitAt = 0;

  const loop = (ts: number) => {
    if (stopped) return;
    rafId = window.requestAnimationFrame(loop);
    if (ts - lastEmitAt < 75) return; // ~13 Hz smooth UI telemetry
    lastEmitAt = ts;

    analyser.getFloatTimeDomainData(timeBuf);
    let sq = 0;
    for (let i = 0; i < timeBuf.length; i++) {
      sq += timeBuf[i] * timeBuf[i];
    }
    const rms = Math.sqrt(sq / timeBuf.length);
    // Relative uncalibrated RMS-to-dB estimate (not a factory-calibrated SPL meter)
    const dbSpl = Math.round(Math.max(20, Math.min(120, 20 * Math.log10(Math.max(rms, 1e-6)) + 94)) * 10) / 10;

    if (dbSpl > dbPeak) dbPeak = dbSpl;
    dbSum += dbSpl;
    dbSamples += 1;
    const dbAvg = Math.round((dbSum / dbSamples) * 10) / 10;

    const { hz, clarity } = detectPitchYin(timeBuf, audioCtx.sampleRate);
    if (hz !== null) {
      const mapped = mapFrequencyToNote(hz, refA4);
      onReading({
        dbSpl,
        dbPeak,
        dbAvg,
        noiseZone: classifyNoiseZone(dbSpl),
        hasPitch: true,
        frequencyHz: Math.round(hz * 10) / 10,
        noteName: mapped.noteName,
        octave: mapped.octave,
        midiNote: mapped.midiNote,
        cents: mapped.cents,
        inTune: Math.abs(mapped.cents) <= 5,
        clarity: Math.round(clarity * 100) / 100,
        satbRange: mapped.satbRange,
        referenceA4: refA4,
      });
    } else {
      onReading({
        dbSpl,
        dbPeak,
        dbAvg,
        noiseZone: classifyNoiseZone(dbSpl),
        hasPitch: false,
        frequencyHz: null,
        noteName: null,
        octave: null,
        midiNote: null,
        cents: 0,
        inTune: false,
        clarity: 0,
        satbRange: null,
        referenceA4: refA4,
      });
    }
  };

  rafId = window.requestAnimationFrame(loop);

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      window.cancelAnimationFrame(rafId);
      try {
        source.disconnect();
        analyser.disconnect();
      } catch {}
      stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      try {
        void audioCtx.close();
      } catch {}
    },
    setReferenceA4: (hz: number) => {
      if (Number.isFinite(hz) && hz >= 415 && hz <= 466) {
        refA4 = hz;
      }
    },
    resetPeak: () => {
      dbPeak = 20;
      dbSum = 0;
      dbSamples = 0;
    },
  };
}
