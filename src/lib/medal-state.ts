/**
 * ============================================================================
 * TINPET OS MEDAL STATE LAYER (14-SLOT VAULT + HLC + POCKET STATION CARTRIDGE)
 * Target: src/lib/medal-state.ts
 * Bridges VaultSlotId (0..13) 1-to-1 onto Pocket PDA's ALL_LIVE_SYNC_SLOTS.
 * ============================================================================
 */

import {
  ALL_LIVE_SYNC_SLOTS,
  getLiveSyncStatus,
  getOrCreateDeviceId,
  pushLiveSyncSlots,
  syncNowLive,
  type LiveSyncSlotId,
} from './live-sync';
import type {
  MedalStateLayer,
  PocketStationManifest,
  StateLogEntry,
  SyncStatusReport,
  UnixMs,
  VaultDomain,
  VaultSlotId,
} from './tinpet-os';

export const VAULT_SLOT_TO_LIVE_SYNC: Readonly<Record<VaultSlotId, LiveSyncSlotId>> = {
  0: ALL_LIVE_SYNC_SLOTS[0],
  1: ALL_LIVE_SYNC_SLOTS[1],
  2: ALL_LIVE_SYNC_SLOTS[2],
  3: ALL_LIVE_SYNC_SLOTS[3],
  4: ALL_LIVE_SYNC_SLOTS[4],
  5: ALL_LIVE_SYNC_SLOTS[5],
  6: ALL_LIVE_SYNC_SLOTS[6],
  7: ALL_LIVE_SYNC_SLOTS[7],
  8: ALL_LIVE_SYNC_SLOTS[8],
  9: ALL_LIVE_SYNC_SLOTS[9],
  10: ALL_LIVE_SYNC_SLOTS[10],
  11: ALL_LIVE_SYNC_SLOTS[11],
  12: ALL_LIVE_SYNC_SLOTS[12],
  13: ALL_LIVE_SYNC_SLOTS[13],
};

interface StoredMedalRecord<T = unknown> {
  readonly id: string;
  readonly slot: VaultSlotId;
  readonly domain: VaultDomain;
  readonly hlc: string;
  readonly updatedAt: UnixMs;
  readonly tombstone: boolean;
  readonly value?: T;
}

export interface PocketStationBridge {
  readManifest(mountPath: string): Promise<PocketStationManifest>;
  readRecords(mountPath: string): Promise<readonly StoredMedalRecord[]>;
  writeRecords(mountPath: string, records: readonly StoredMedalRecord[], lastHlc: string): Promise<void>;
}

export interface CloudSyncBridge {
  syncSlots(slots: readonly LiveSyncSlotId[]): Promise<{ online: boolean; syncedAt: UnixMs | null }>;
}

export interface PocketMedalStateOptions {
  readonly storageKey?: string;
  readonly deviceId?: string;
  readonly persistToLocalStorage?: boolean;
  readonly cloudBridge?: CloudSyncBridge;
  readonly stationBridge?: PocketStationBridge;
}

const DEFAULT_STORAGE_KEY = 'tinpet-os-medal-state-v1';
const MAX_STATE_LOG_ENTRIES = 500;

function makeKey(slot: VaultSlotId, id: string): string {
  return `${slot}::${id}`;
}

function createInMemoryStationBridge(): PocketStationBridge {
  const volumes = new Map<string, { manifest: PocketStationManifest; records: StoredMedalRecord[] }>();
  return {
    async readManifest(mountPath: string): Promise<PocketStationManifest> {
      const existing = volumes.get(mountPath);
      if (existing) return existing.manifest;
      const manifest: PocketStationManifest = {
        volumeId: `ps_${mountPath.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default'}`,
        label: mountPath,
        totalBytes: 32 * 1024 * 1024 * 1024,
        freeBytes: 28 * 1024 * 1024 * 1024,
        lastSnapshotHlc: '',
        encryptedVaultPaths: {},
        mountedRooms: [],
      };
      volumes.set(mountPath, { manifest, records: [] });
      return manifest;
    },
    async readRecords(mountPath: string): Promise<readonly StoredMedalRecord[]> {
      return volumes.get(mountPath)?.records ?? [];
    },
    async writeRecords(mountPath: string, records: readonly StoredMedalRecord[], lastHlc: string): Promise<void> {
      const prev = await this.readManifest(mountPath);
      const encryptedVaultPaths: Partial<Record<VaultSlotId, string>> = {};
      for (const rec of records) {
        encryptedVaultPaths[rec.slot] = `${mountPath}/vault/slot_${rec.slot}.enc.json`;
      }
      volumes.set(mountPath, {
        manifest: {
          ...prev,
          lastSnapshotHlc: lastHlc || prev.lastSnapshotHlc,
          encryptedVaultPaths,
        },
        records: [...records],
      });
    },
  };
}

export class PocketMedalState implements MedalStateLayer {
  private readonly storageKey: string;
  private readonly deviceId: string;
  private readonly persistToLocalStorage: boolean;
  private readonly cloudBridge: CloudSyncBridge;
  private readonly stationBridge: PocketStationBridge;

  private readonly records = new Map<string, StoredMedalRecord>();
  private readonly dirtySlots = new Set<VaultSlotId>();
  private readonly stateLog: StateLogEntry[] = [];

  private seq = 0;
  private lastPhysicalMs = 0;
  private hlcCounter = 0;
  private lastHlc: string | null = null;
  private lastCloudSyncedAt: UnixMs | null = null;
  private lastCloudSyncedHlc: string | null = null;
  private mountedPath: string | null = null;
  private mountedManifest: PocketStationManifest | null = null;

  constructor(options: PocketMedalStateOptions = {}) {
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.deviceId = options.deviceId ?? safeDeviceId();
    this.persistToLocalStorage = options.persistToLocalStorage ?? true;
    this.cloudBridge = options.cloudBridge ?? createDefaultCloudBridge();
    this.stationBridge = options.stationBridge ?? createInMemoryStationBridge();
    this.hydrateFromStorage();
  }

  public getStateLog(): readonly StateLogEntry[] {
    return this.stateLog;
  }

  public getMountedManifest(): PocketStationManifest | null {
    return this.mountedManifest;
  }

  public getPendingDirtySlots(): readonly VaultSlotId[] {
    return Array.from(this.dirtySlots).sort((a, b) => a - b);
  }

  public async read<T>(slot: VaultSlotId, id: string): Promise<T | null> {
    const rec = this.records.get(makeKey(slot, id));
    if (!rec || rec.tombstone) return null;
    return (rec.value as T) ?? null;
  }

  public async write<T>(
    slot: VaultSlotId,
    domain: VaultDomain,
    id: string,
    value: T,
  ): Promise<StateLogEntry<T>> {
    const now = Date.now();
    const hlc = this.nextHlc(now);
    const rec: StoredMedalRecord<T> = {
      id,
      slot,
      domain,
      hlc,
      updatedAt: now,
      tombstone: false,
      value,
    };
    this.records.set(makeKey(slot, id), rec);
    this.dirtySlots.add(slot);
    this.lastHlc = hlc;

    const entry: StateLogEntry<T> = {
      seq: ++this.seq,
      hlc,
      slot,
      domain,
      recordId: id,
      op: 'UPSERT',
      payload: value,
      originDeviceId: this.deviceId,
      timestamp: now,
    };
    this.appendLog(entry);
    this.persistToStorage();
    return entry;
  }

  public async tombstone(
    slot: VaultSlotId,
    domain: VaultDomain,
    id: string,
  ): Promise<StateLogEntry<never>> {
    const now = Date.now();
    const hlc = this.nextHlc(now);
    const rec: StoredMedalRecord<never> = {
      id,
      slot,
      domain,
      hlc,
      updatedAt: now,
      tombstone: true,
    };
    this.records.set(makeKey(slot, id), rec);
    this.dirtySlots.add(slot);
    this.lastHlc = hlc;

    const entry: StateLogEntry<never> = {
      seq: ++this.seq,
      hlc,
      slot,
      domain,
      recordId: id,
      op: 'TOMBSTONE',
      originDeviceId: this.deviceId,
      timestamp: now,
    };
    this.appendLog(entry);
    this.persistToStorage();
    return entry;
  }

  public async queryByDomain<T>(
    slot: VaultSlotId,
    domain: VaultDomain,
    limit = 100,
  ): Promise<readonly T[]> {
    const out: T[] = [];
    for (const rec of this.records.values()) {
      if (rec.slot === slot && rec.domain === domain && !rec.tombstone && rec.value !== undefined) {
        out.push(rec.value as T);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  public async syncCloudVault(slots?: readonly VaultSlotId[]): Promise<SyncStatusReport> {
    const targetVaultSlots: VaultSlotId[] =
      slots && slots.length > 0 ? [...slots] : Array.from(this.dirtySlots);
    const liveSlots = Array.from(
      new Set(targetVaultSlots.map((slot) => VAULT_SLOT_TO_LIVE_SYNC[slot])),
    );

    const res = await this.cloudBridge.syncSlots(liveSlots);
    if (res.online) {
      for (const s of targetVaultSlots) {
        this.dirtySlots.delete(s);
      }
      this.lastCloudSyncedAt = res.syncedAt ?? Date.now();
      this.lastCloudSyncedHlc = this.lastHlc;
    }

    return {
      transport: 'CLOUDFLARE_DO_VAULT',
      online: res.online,
      pendingPushCount: this.dirtySlots.size,
      lastSyncedAt: this.lastCloudSyncedAt,
      lastSyncedHlc: this.lastCloudSyncedHlc,
    };
  }

  public async mountPocketStation(mountPath: string): Promise<PocketStationManifest> {
    const cleanPath = mountPath.trim();
    if (!cleanPath) {
      throw new Error('Pocket Station mountPath must not be empty.');
    }
    const manifest = await this.stationBridge.readManifest(cleanPath);
    this.mountedPath = cleanPath;
    this.mountedManifest = manifest;
    return manifest;
  }

  public async syncPocketStation(
    direction: 'PUSH' | 'PULL' | 'BIDIRECTIONAL',
  ): Promise<SyncStatusReport> {
    if (!this.mountedPath) {
      throw new Error('No Pocket Station cartridge is currently mounted.');
    }

    const remoteRecords = await this.stationBridge.readRecords(this.mountedPath);
    const remoteMap = new Map<string, StoredMedalRecord>();
    for (const r of remoteRecords) {
      remoteMap.set(makeKey(r.slot, r.id), r);
    }

    if (direction === 'PULL' || direction === 'BIDIRECTIONAL') {
      let localMutated = false;
      for (const [k, remote] of remoteMap.entries()) {
        const local = this.records.get(k);
        if (!local || remote.hlc > local.hlc) {
          this.records.set(k, remote);
          if (!this.lastHlc || remote.hlc > this.lastHlc) {
            this.lastHlc = remote.hlc;
          }
          localMutated = true;
        }
      }
      if (localMutated) {
        this.persistToStorage();
      }
    }

    if (direction === 'PUSH' || direction === 'BIDIRECTIONAL') {
      const mergedMap = new Map<string, StoredMedalRecord>(remoteMap);
      for (const [k, local] of this.records.entries()) {
        const remote = mergedMap.get(k);
        if (!remote || local.hlc >= remote.hlc) {
          mergedMap.set(k, local);
        }
      }
      const snapshotHlc = this.lastHlc ?? this.nextHlc(Date.now());
      await this.stationBridge.writeRecords(
        this.mountedPath,
        Array.from(mergedMap.values()),
        snapshotHlc,
      );
      this.mountedManifest = await this.stationBridge.readManifest(this.mountedPath);
    }

    const now = Date.now();
    return {
      transport: 'SD_POCKET_STATION',
      online: true,
      pendingPushCount: 0,
      lastSyncedAt: now,
      lastSyncedHlc: this.lastHlc,
    };
  }

  public async unmountPocketStation(): Promise<void> {
    this.mountedPath = null;
    this.mountedManifest = null;
  }

  private nextHlc(nowMs: UnixMs): string {
    if (nowMs > this.lastPhysicalMs) {
      this.lastPhysicalMs = nowMs;
      this.hlcCounter = 0;
    } else {
      this.hlcCounter += 1;
    }
    const tsPart = String(this.lastPhysicalMs).padStart(15, '0');
    const ctrPart = String(this.hlcCounter).padStart(4, '0');
    return `${tsPart}-${ctrPart}-${this.deviceId}`;
  }

  private appendLog(entry: StateLogEntry): void {
    this.stateLog.push(entry);
    if (this.stateLog.length > MAX_STATE_LOG_ENTRIES) {
      this.stateLog.splice(0, this.stateLog.length - MAX_STATE_LOG_ENTRIES);
    }
  }

  private hydrateFromStorage(): void {
    if (!this.persistToLocalStorage || typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        records?: StoredMedalRecord[];
        lastHlc?: string | null;
      };
      if (Array.isArray(parsed.records)) {
        for (const rec of parsed.records) {
          this.records.set(makeKey(rec.slot, rec.id), rec);
        }
      }
      if (typeof parsed.lastHlc === 'string') {
        this.lastHlc = parsed.lastHlc;
      }
    } catch {
      // Ignore corrupt local snapshot and start clean.
    }
  }

  private persistToStorage(): void {
    if (!this.persistToLocalStorage || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          records: Array.from(this.records.values()),
          lastHlc: this.lastHlc,
        }),
      );
    } catch {
      // Never crash writes on storage quota errors.
    }
  }
}

function safeDeviceId(): string {
  try {
    return getOrCreateDeviceId();
  } catch {
    return 'tinpet-node';
  }
}

function createDefaultCloudBridge(): CloudSyncBridge {
  return {
    async syncSlots(slots: readonly LiveSyncSlotId[]): Promise<{ online: boolean; syncedAt: UnixMs | null }> {
      const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
      const status = getLiveSyncStatus();
      if (!online || !status.linked) {
        return { online: false, syncedAt: status.lastSyncedAt };
      }
      if (slots.length > 0) {
        await pushLiveSyncSlots([...slots]);
      }
      const next = await syncNowLive({ fullPull: false });
      return { online: next.state !== 'offline' && next.state !== 'error', syncedAt: next.lastSyncedAt };
    },
  };
}
