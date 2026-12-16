import { APP_VERSION } from './pda-db';
import { getNativeBridge } from './platform-bridge';

export interface PdaHudWidgetPayload {
  version: string;
  title?: string;
  badge: string;
  body?: string;
  todayLine: string;
  nextEvent: string;
  taskCount: number;
  bookCount: number;
  verseRef: string;
  verseText: string;
  ledgerLine: string;
  activeStage: string;
  module?: FrameModuleId;
  updatedAt: number;
}

const HUD_WIDGET_STORAGE_KEY = 'pocket-pda-hud-widget-v1';
let lastHudWidgetPayload: PdaHudWidgetPayload | null = null;

function readStoredHudPayload(): PdaHudWidgetPayload | null {
  if (lastHudWidgetPayload) return lastHudWidgetPayload;
  try {
    const raw = localStorage.getItem(HUD_WIDGET_STORAGE_KEY);
    if (raw) {
      lastHudWidgetPayload = JSON.parse(raw) as PdaHudWidgetPayload;
      return lastHudWidgetPayload;
    }
  } catch {}
  return null;
}

export function getLastHudWidgetPayloadJson(): string {
  const cached = readStoredHudPayload();
  if (cached) return JSON.stringify(cached);
  return JSON.stringify({
    version: APP_VERSION,
    title: `Pocket PDA · v${APP_VERSION}`,
    badge: 'Ready',
    body: 'One House: Vault · Maps · Calc',
    todayLine: 'Tap to open Today Agenda',
    nextEvent: 'No upcoming event',
    taskCount: 0,
    bookCount: 40,
    verseRef: 'Psalm 119:105',
    verseText: 'Thy word is a lamp unto my feet, and a light unto my path.',
    ledgerLine: 'One House: Vault · Maps · Calc',
    activeStage: 'adult',
    module: 'steward_hub',
    updatedAt: Date.now(),
  } satisfies PdaHudWidgetPayload);
}

export type FrameModuleId =
  | 'steward_hub'
  | 'empty'
  | 'palm_folio'
  | 'daily_proverb'
  | 'next_task'
  | 'countdown'
  | 'scratchpad';

export interface FrameState {
  module: FrameModuleId;
  countdownLabel: string;
  countdownDate: string;
  scratchText: string;
  updatedAt?: number;
}

export const FRAME_STORAGE_KEY = 'pocket-pda-modular-frame-v1';
export const MINI_WIDGET_OPEN_KEY = 'pocket-pda-mini-widget-popped-v1';

const VALID_MODULES: ReadonlyArray<FrameModuleId> = [
  'steward_hub',
  'empty',
  'palm_folio',
  'daily_proverb',
  'next_task',
  'countdown',
  'scratchpad',
];

export function defaultFrameState(): FrameState {
  return {
    module: 'steward_hub',
    countdownLabel: 'Semester Milestone',
    countdownDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    scratchText: '',
    updatedAt: 0,
  };
}

export function normalizeFrameState(raw?: Partial<FrameState> | null): FrameState {
  const def = defaultFrameState();
  const rawMod = raw?.module === 'empty' && !raw?.updatedAt ? 'steward_hub' : raw?.module;
  const mod = rawMod && VALID_MODULES.includes(rawMod) ? rawMod : 'steward_hub';
  return {
    module: mod,
    countdownLabel: typeof raw?.countdownLabel === 'string' ? raw.countdownLabel : def.countdownLabel,
    countdownDate: typeof raw?.countdownDate === 'string' && raw.countdownDate ? raw.countdownDate : def.countdownDate,
    scratchText: typeof raw?.scratchText === 'string' ? raw.scratchText : '',
    updatedAt: typeof raw?.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
  };
}

export function loadFrameState(): FrameState {
  try {
    const raw = localStorage.getItem(FRAME_STORAGE_KEY);
    if (!raw) return defaultFrameState();
    return normalizeFrameState(JSON.parse(raw) as Partial<FrameState>);
  } catch {
    return defaultFrameState();
  }
}

export function saveFrameState(next: FrameState, opts?: { fromRemoteSync?: boolean }): FrameState {
  const normalized = normalizeFrameState({
    ...next,
    updatedAt: opts?.fromRemoteSync ? next.updatedAt || Date.now() : Date.now(),
  });
  try {
    localStorage.setItem(FRAME_STORAGE_KEY, JSON.stringify(normalized));
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pocket-frame-changed', { detail: normalized }));
    if (!opts?.fromRemoteSync) {
      window.dispatchEvent(new CustomEvent('pocket-live-sync-dirty', { detail: { slots: ['modular-frame'] } }));
    }
  }
  return normalized;
}

export function mergeFrameState(
  localRaw: Partial<FrameState> | null | undefined,
  remoteRaw: Partial<FrameState> | null | undefined
): { merged: FrameState; changedLocal: boolean } {
  const local = normalizeFrameState(localRaw);
  const remote = normalizeFrameState(remoteRaw);
  const locTs = local.updatedAt || 0;
  const remTs = remote.updatedAt || 0;
  if (remTs > locTs) {
    return { merged: remote, changedLocal: true };
  }
  return { merged: local, changedLocal: false };
}

export function loadMiniWidgetPopped(): boolean {
  try {
    return localStorage.getItem(MINI_WIDGET_OPEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMiniWidgetPopped(open: boolean): void {
  try {
    localStorage.setItem(MINI_WIDGET_OPEN_KEY, open ? 'true' : 'false');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pocket-mini-widget-changed', { detail: open }));
    }
  } catch {}
}

export function computeFrameWidgetSummary(
  state: FrameState,
  extras?: { nextTaskTitle?: string; palmSolved?: number; palmSymbols?: number }
): { badge: string; body: string } {
  switch (state.module) {
    case 'steward_hub':
      return {
        badge: `v${APP_VERSION} · 64-Bit`,
        body: extras?.nextTaskTitle ? `Next: ${extras.nextTaskTitle} · 40 Books · 7 Games` : `40 Books · 7 Games · ${extras?.palmSolved ?? 0}/21 Seals Ready`,
      };
    case 'palm_folio':
      return {
        badge: 'Palm Folio',
        body: `${extras?.palmSolved ?? 0}/9 Trials · ${extras?.palmSymbols ?? 0}/6 Symbols`,
      };
    case 'daily_proverb':
      return {
        badge: 'Daily Wisdom',
        body: 'Trust in the Lord with all your heart (Prov 3:5–6)',
      };
    case 'next_task':
      return {
        badge: 'Next Focus',
        body: extras?.nextTaskTitle || 'All tasks caught up today',
      };
    case 'countdown': {
      const target = new Date(`${state.countdownDate}T00:00:00`).getTime();
      const todayStart = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`).getTime();
      const days = Math.round((target - todayStart) / 86400000);
      const dayLabel = days === 0 ? 'Today!' : days > 0 ? `${days}d left` : `${Math.abs(days)}d ago`;
      return {
        badge: 'Countdown',
        body: `${dayLabel} · ${state.countdownLabel || 'Milestone'}`,
      };
    }
    case 'scratchpad':
      return {
        badge: 'Scratchpad',
        body: state.scratchText.trim() || 'Tap to jot a quick note…',
      };
    default:
      return {
        badge: 'Desk Frame',
        body: 'Calm open space · Tap Snap & Scan or Quick Note anytime',
      };
  }
}

export function pushFrameToAndroidWidget(
  state: FrameState,
  extras?: { nextTaskTitle?: string; palmSolved?: number; palmSymbols?: number }
): void {
  try {
    const bridge = getNativeBridge();
    const summary = computeFrameWidgetSummary(state, extras);
    const prev = readStoredHudPayload();
    const merged: PdaHudWidgetPayload = {
      version: APP_VERSION,
      title: `Pocket PDA · v${APP_VERSION}`,
      badge: summary.badge,
      body: summary.body,
      todayLine: prev?.todayLine || summary.body,
      nextEvent: prev?.nextEvent || 'No upcoming event',
      taskCount: prev?.taskCount ?? 0,
      bookCount: prev?.bookCount ?? 40,
      verseRef: prev?.verseRef || 'Psalm 119:105',
      verseText: prev?.verseText || 'Thy word is a lamp unto my feet, and a light unto my path.',
      ledgerLine: prev?.ledgerLine || 'One House: Vault · Maps · Calc',
      activeStage: prev?.activeStage || 'adult',
      module: state.module,
      updatedAt: Date.now(),
    };
    lastHudWidgetPayload = merged;
    const json = JSON.stringify(merged);
    try {
      localStorage.setItem(HUD_WIDGET_STORAGE_KEY, json);
    } catch {}
    if (bridge?.updateHomeWidget) {
      bridge.updateHomeWidget(json);
    }
  } catch {}
}

export function syncPdaHudWidget(
  payload: Omit<PdaHudWidgetPayload, 'version' | 'updatedAt'> & { version?: string; updatedAt?: number }
): void {
  try {
    const prev = readStoredHudPayload();
    const merged: PdaHudWidgetPayload = {
      version: payload.version || APP_VERSION,
      title: payload.title || `Pocket PDA · v${APP_VERSION}`,
      badge: payload.badge,
      body: payload.body || payload.todayLine,
      todayLine: payload.todayLine,
      nextEvent: payload.nextEvent,
      taskCount: payload.taskCount,
      bookCount: payload.bookCount,
      verseRef: payload.verseRef,
      verseText: payload.verseText,
      ledgerLine: payload.ledgerLine,
      activeStage: payload.activeStage,
      module: payload.module || prev?.module || 'steward_hub',
      updatedAt: payload.updatedAt || Date.now(),
    };
    lastHudWidgetPayload = merged;
    const json = JSON.stringify(merged);
    try {
      localStorage.setItem(HUD_WIDGET_STORAGE_KEY, json);
    } catch {}
    const bridge = getNativeBridge();
    bridge?.updateHomeWidget?.(json);
  } catch {}
}
