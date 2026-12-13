// src/lib/door-physics-asmr.ts — Mark VI: Colossal v6.1.4
// Matthew 7:7 "Opening a Door" Spring Physics, Pixel 6 Micro-Haptics & 4-Wing ASMR Atmospheres

export type WingAtmosphereId =
  | 'COMMAND_OBSIDIAN'
  | 'AUDI_VIRTUAL_COCKPIT'
  | 'BIBLE_ARCHIVAL_INK'
  | 'PARLOR_WALNUT_BRASS';

export interface WingAtmosphereTokens {
  readonly surfaceBg: string;
  readonly headerBgDark: string;
  readonly edgeHighlight1px: string;
  readonly accentPrimary: string;
  readonly doorSpringTransition: string;
}

export const WING_ASMR_ATMOSPHERES: Readonly<Record<WingAtmosphereId, WingAtmosphereTokens>> = {
  COMMAND_OBSIDIAN: {
    surfaceBg: 'linear-gradient(160deg, #111622 0%, #07090F 100%)',
    headerBgDark: 'border-amber-500/30 bg-[#0d121d]/95',
    edgeHighlight1px: '1px solid rgba(245, 158, 11, 0.48)',
    accentPrimary: '#F59E0B',
    doorSpringTransition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
  },
  AUDI_VIRTUAL_COCKPIT: {
    surfaceBg: 'linear-gradient(160deg, #18181B 0%, #09090B 100%)',
    headerBgDark: 'border-red-500/35 bg-[#131014]/95',
    edgeHighlight1px: '1px solid rgba(239, 68, 68, 0.55)',
    accentPrimary: '#EF4444',
    doorSpringTransition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
  },
  BIBLE_ARCHIVAL_INK: {
    surfaceBg: 'linear-gradient(160deg, #1C1917 0%, #0C0A09 100%)',
    headerBgDark: 'border-amber-400/30 bg-[#171411]/95',
    edgeHighlight1px: '1px solid rgba(251, 191, 36, 0.42)',
    accentPrimary: '#FBBF24',
    doorSpringTransition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease',
  },
  PARLOR_WALNUT_BRASS: {
    surfaceBg: 'linear-gradient(160deg, #27170E 0%, #120B07 100%)',
    headerBgDark: 'border-amber-600/40 bg-[#1c130d]/95',
    edgeHighlight1px: '1px solid rgba(217, 119, 6, 0.65)',
    accentPrimary: '#D97706',
    doorSpringTransition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
  },
};

export function detectWingAtmosphereFromTitle(contextLabel: string): WingAtmosphereId {
  const s = (contextLabel || '').toLowerCase();
  if (/(audi|car|q5|obd|cockpit|telemetry|horizon)/.test(s)) return 'AUDI_VIRTUAL_COCKPIT';
  if (/(bible|scripture|stillness|prayer|sabbath|torah|wwjd|library|book|lexicon|dictionary)/.test(s)) {
    return 'BIBLE_ARCHIVAL_INK';
  }
  if (/(parlor|palm folio|chess|word rack|poetry|arcade|memory|hermetic|cipher)/.test(s)) {
    return 'PARLOR_WALNUT_BRASS';
  }
  return 'COMMAND_OBSIDIAN';
}

let asmrAudioCtx: AudioContext | null = null;
let mechanicalSwitchSoundEnabled = true;

export function setMechanicalSwitchAcoustics(enabled: boolean): void {
  mechanicalSwitchSoundEnabled = enabled;
}

export function triggerDoorKnockHapticAndSpring(mode: 'DOOR_OPEN' | 'SOFT_TICK' = 'DOOR_OPEN'): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(mode === 'DOOR_OPEN' ? 12 : 6);
    } catch {
      // Ignore restricted vibration context
    }
  }

  if (!mechanicalSwitchSoundEnabled || typeof window === 'undefined') return;
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-tinpet-modality') === 'CAR_DESK') {
    return;
  }
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!asmrAudioCtx) asmrAudioCtx = new Ctx();
    if (asmrAudioCtx.state === 'suspended') return;

    const osc = asmrAudioCtx.createOscillator();
    const gain = asmrAudioCtx.createGain();
    osc.type = 'sine';
    const startFreq = mode === 'DOOR_OPEN' ? 185 : 240;
    osc.frequency.setValueAtTime(startFreq, asmrAudioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, asmrAudioCtx.currentTime + 0.014);

    gain.gain.setValueAtTime(0.05, asmrAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, asmrAudioCtx.currentTime + 0.015);

    osc.connect(gain);
    gain.connect(asmrAudioCtx.destination);
    osc.start();
    osc.stop(asmrAudioCtx.currentTime + 0.016);
  } catch {
    // Silent fallback
  }
}
