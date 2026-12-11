/**
 * ============================================================================
 * TINPET OS RUNTIME SINGLETON & MODALITY PERSISTENCE
 * Target: src/lib/tinpet-runtime.ts
 * ============================================================================
 */

import { PocketMedalState } from './medal-state';
import { PocketTinpetKernel } from './tinpet-kernel';
import { mountPocketRooms } from './tinpet-rooms';
import { applyModalityCssTokens } from './omnitrix-modality';
import { sharedAudioBus64 } from './engine-64bit';
import { setSoundFxModality } from './sound-fx';
import type {
  BusAuditRecord,
  ModalityPolicy,
  OSModality,
  VaultSlotId,
} from './tinpet-os';

export const TINPET_MODALITY_STORAGE = 'tinpet-os-active-modality-v1';

export const ALL_OS_MODALITIES: readonly {
  readonly id: OSModality;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}[] = [
  {
    id: 'POCKET_PDA',
    label: 'Pocket PDA',
    shortLabel: 'Pocket PDA',
    description: 'Full spatial desk, rich A2UI cards, 6 tools, cloud fallback allowed.',
  },
  {
    id: 'CAR_DESK',
    label: 'Car Desk',
    shortLabel: 'Car Desk',
    description: 'Glanceable HUD cards, 4 tools, AEC forced on, PTT barge-in safety.',
  },
  {
    id: 'HEADLESS_VOICE',
    label: 'Headless Voice',
    shortLabel: 'Voice Only',
    description: 'Spoken-only responses, 4 tools, strict offline local execution.',
  },
  {
    id: 'POCKET_STATION_DOCK',
    label: 'Station Dock',
    shortLabel: 'Station Dock',
    description: 'Docked 15.6" workstation, rich cards, 8 tools, local cartridge mode.',
  },
  {
    id: 'SHIELD_TV_10FT',
    label: 'Shield TV 10-Ft',
    shortLabel: 'Shield TV',
    description: '10-foot Leanback interface, roving D-Pad focus rings, 6 glanceable cards.',
  },
];

export interface TinpetRuntimeSnapshot {
  readonly booted: boolean;
  readonly modality: OSModality;
  readonly policy: ModalityPolicy;
  readonly deviceCount: number;
  readonly dirtySlots: readonly VaultSlotId[];
  readonly recentAuditCount: number;
  readonly lastAudit: BusAuditRecord | null;
}

const VALID_MODALITIES = new Set<OSModality>([
  'POCKET_PDA',
  'CAR_DESK',
  'HEADLESS_VOICE',
  'POCKET_STATION_DOCK',
  'SHIELD_TV_10FT',
]);

export function loadSavedOSModality(): OSModality {
  if (typeof localStorage === 'undefined') return 'POCKET_PDA';
  try {
    const raw = localStorage.getItem(TINPET_MODALITY_STORAGE) as OSModality | null;
    if (raw && VALID_MODALITIES.has(raw)) return raw;
  } catch {
    // Ignore storage read errors
  }
  return 'POCKET_PDA';
}

export function saveOSModality(modality: OSModality): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(TINPET_MODALITY_STORAGE, modality);
  } catch {
    // Ignore storage write errors
  }
}

let singletonKernel: PocketTinpetKernel | null = null;
let singletonState: PocketMedalState | null = null;
let bootPromise: Promise<PocketTinpetKernel> | null = null;
let recentAuditCount = 0;
let lastAudit: BusAuditRecord | null = null;
const recentAuditLog: BusAuditRecord[] = [];
const listeners = new Set<(snap: TinpetRuntimeSnapshot) => void>();

function emitSnapshot(): void {
  const snap = getTinpetRuntimeSnapshot();
  for (const fn of listeners) {
    fn(snap);
  }
}

export function getTinpetKernel(): PocketTinpetKernel {
  if (!singletonKernel) {
    singletonState = new PocketMedalState();
    singletonKernel = new PocketTinpetKernel({
      state: singletonState,
      onAuditRecord: (rec) => {
        recentAuditCount += 1;
        lastAudit = rec;
        recentAuditLog.push(rec);
        if (recentAuditLog.length > 200) recentAuditLog.shift();
        emitSnapshot();
      },
    });
  }
  return singletonKernel;
}

export async function ensureTinpetBooted(): Promise<PocketTinpetKernel> {
  const kernel = getTinpetKernel();
  if (kernel.isBooted()) return kernel;
  if (!bootPromise) {
    bootPromise = kernel
      .boot(loadSavedOSModality())
      .then(() => {
        mountPocketRooms(kernel);
        applyModalityCssTokens(kernel.getModality());
        sharedAudioBus64.setModality(kernel.getModality());
        setSoundFxModality(kernel.getModality());
        emitSnapshot();
        return kernel;
      })
      .finally(() => {
        bootPromise = null;
      });
  }
  return bootPromise;
}

export async function switchTinpetModality(modality: OSModality): Promise<TinpetRuntimeSnapshot> {
  const kernel = await ensureTinpetBooted();
  await kernel.setModality(modality);
  saveOSModality(modality);
  applyModalityCssTokens(modality);
  sharedAudioBus64.setModality(modality);
  setSoundFxModality(modality);
  emitSnapshot();
  return getTinpetRuntimeSnapshot();
}

export function getTinpetRuntimeSnapshot(): TinpetRuntimeSnapshot {
  const kernel = getTinpetKernel();
  return {
    booted: kernel.isBooted(),
    modality: kernel.getModality(),
    policy: kernel.getPolicy(),
    deviceCount: kernel.listHardwareDevices().length,
    dirtySlots: singletonState ? singletonState.getPendingDirtySlots() : [],
    recentAuditCount,
    lastAudit,
  };
}

export function subscribeTinpetRuntime(
  listener: (snap: TinpetRuntimeSnapshot) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTinpetAuditLog(): readonly BusAuditRecord[] {
  return recentAuditLog.slice();
}

let activeSpatialRoomId: string | null = null;

export function setActiveTinpetRoom(roomId: string | null): void {
  activeSpatialRoomId = roomId;
  const kernel = getTinpetKernel();
  if (kernel.isBooted()) {
    kernel.setActiveRoom(roomId);
  }
}

export function getActiveTinpetRoom(): string | null {
  return activeSpatialRoomId;
}
