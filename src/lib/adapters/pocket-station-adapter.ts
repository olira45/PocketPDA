/**
 * ============================================================================
 * POCKET STATION USB-C / SD CARTRIDGE TRANSPORT ADAPTER
 * Target: src/lib/adapters/pocket-station-adapter.ts
 * ============================================================================
 */

import type {
  BusExecutionResult,
  HardwareDeviceNode,
  HardwareTraitEvent,
  MedalStateLayer,
  PocketStationAdapterConfig,
  PocketStationManifest,
  SyncStatusReport,
  TransportAdapter,
  UnifiedBusCapability,
} from '../tinpet-os';

export interface CartridgeFsBridge {
  probe(mountPoint: string): Promise<boolean>;
}

const DEFAULT_CARTRIDGE_BRIDGE: CartridgeFsBridge = {
  async probe(mountPoint) {
    return Boolean(mountPoint && mountPoint.trim().length > 0);
  },
};

export class PocketStationAdapter implements TransportAdapter<PocketStationAdapterConfig> {
  public readonly id = 'pocket_station';
  public readonly transport = 'LOCAL_FS_CARTRIDGE' as const;

  private readonly state: MedalStateLayer;
  private readonly fsBridge: CartridgeFsBridge;
  private readonly listeners = new Set<(event: HardwareTraitEvent) => void>();
  private config: PocketStationAdapterConfig | null = null;
  private manifest: PocketStationManifest | null = null;
  private mounted = false;

  constructor(state: MedalStateLayer, fsBridge: CartridgeFsBridge = DEFAULT_CARTRIDGE_BRIDGE) {
    this.state = state;
    this.fsBridge = fsBridge;
  }

  public async start(config: PocketStationAdapterConfig): Promise<void> {
    this.config = config;
    const available = await this.fsBridge.probe(config.mountPoint);
    if (!available) {
      this.mounted = false;
      return;
    }
    this.manifest = await this.state.mountPocketStation(config.mountPoint);
    this.mounted = true;
    this.emitEvent('trait.storage_cartridge', 'CartridgeMounted', {
      mountPoint: config.mountPoint,
      volumeId: this.manifest.volumeId,
      label: this.manifest.label,
    });
  }

  public async stop(): Promise<void> {
    if (this.mounted) {
      await this.state.unmountPocketStation();
      this.mounted = false;
      this.emitEvent('trait.storage_cartridge', 'CartridgeUnmounted', {
        mountPoint: this.config?.mountPoint ?? '',
      });
    }
    this.manifest = null;
  }

  public getDevices(): readonly HardwareDeviceNode[] {
    return [
      {
        id: this.id,
        roomId: 'room.dock',
        primaryDeviceType: 'STORAGE_CARTRIDGE',
        transport: this.transport,
        online: this.mounted,
        traits: [
          {
            clusterId: 'trait.storage_cartridge',
            attributes: {
              mounted: this.mounted,
              mountPoint: this.config?.mountPoint ?? '',
              volumeId: this.manifest?.volumeId ?? '',
              lastSnapshotHlc: this.manifest?.lastSnapshotHlc ?? '',
            },
            commandNames: ['manifest', 'sync_snapshot'],
            eventNames: ['CartridgeMounted', 'CartridgeSynced', 'CartridgeUnmounted'],
          },
        ],
      },
    ];
  }

  public toBusCapabilities(): readonly UnifiedBusCapability[] {
    const manifestCap: UnifiedBusCapability<Record<string, never>, PocketStationManifest | null> = {
      address: 'device.pocket_station.manifest',
      sourceKind: 'HARDWARE_TRAIT',
      roomOrDeviceId: this.id,
      summary: 'Read mounted USB-C or 128 GB SD Pocket Station cartridge manifest.',
      keywords: ['pocket station', 'sd card', 'usb', 'cartridge', 'backup', 'manifest'],
      riskTier: 'READ_ONLY',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK', 'POCKET_STATION_DOCK'],
      inputSchema: { type: 'object', properties: {}, required: [] },
      execute: async (): Promise<BusExecutionResult<PocketStationManifest | null>> => ({
        ok: true,
        address: 'device.pocket_station.manifest',
        data: this.manifest,
        ui: {
          cardType: 'device.pocket_station.manifest',
          spoken: this.mounted
            ? `Pocket Station cartridge ${this.manifest?.label || 'volume'} is mounted.`
            : 'No Pocket Station cartridge is mounted.',
          glanceable: {
            headline: this.mounted ? 'Cartridge Mounted' : 'No Cartridge',
            subline: this.manifest?.label || this.config?.mountPoint || 'Insert USB-C / SD',
            badge: this.mounted ? '128GB ARK' : 'DETACHED',
          },
        },
        latencyMs: 0,
      }),
    };

    const syncCap: UnifiedBusCapability<
      { direction?: 'PUSH' | 'PULL' | 'BIDIRECTIONAL' },
      SyncStatusReport
    > = {
      address: 'device.pocket_station.sync_snapshot',
      sourceKind: 'HARDWARE_TRAIT',
      roomOrDeviceId: this.id,
      summary: 'Sync encrypted MedalStateLayer records with the mounted Pocket Station cartridge.',
      keywords: ['sync', 'ark', 'snapshot', 'sd card', 'pocket station', 'backup'],
      riskTier: 'MUTATE_LOCAL',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK'],
      inputSchema: {
        type: 'object',
        properties: {
          direction: {
            type: 'string',
            description: 'Sync direction',
            enum: ['PUSH', 'PULL', 'BIDIRECTIONAL'],
            default: 'BIDIRECTIONAL',
          },
        },
        required: [],
      },
      execute: async (args): Promise<BusExecutionResult<SyncStatusReport>> => {
        if (!this.mounted) {
          return {
            ok: false,
            address: 'device.pocket_station.sync_snapshot',
            error: {
              code: 'HARDWARE_OFFLINE',
              message: 'No Pocket Station cartridge is currently mounted.',
              retryable: true,
            },
            latencyMs: 0,
          };
        }
        const direction = args.direction ?? 'BIDIRECTIONAL';
        const report = await this.state.syncPocketStation(direction);
        this.emitEvent('trait.storage_cartridge', 'CartridgeSynced', {
          direction,
          lastSyncedHlc: report.lastSyncedHlc ?? '',
        });
        return {
          ok: true,
          address: 'device.pocket_station.sync_snapshot',
          data: report,
          ui: {
            cardType: 'device.pocket_station.sync',
            spoken: `Pocket Station ${direction.toLowerCase()} sync complete.`,
            glanceable: {
              headline: 'Cartridge Synced',
              subline: `${direction} · ${report.lastSyncedHlc || 'HLC Ready'}`,
              badge: 'ARK SYNC',
            },
          },
          latencyMs: 0,
        };
      },
    };

    return [manifestCap, syncCap];
  }

  public onTraitEvent(listener: (event: HardwareTraitEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitEvent(clusterId: string, eventName: string, payload: Record<string, unknown>): void {
    const ev: HardwareTraitEvent = {
      deviceId: this.id,
      clusterId,
      eventName,
      timestamp: Date.now(),
      payload,
    };
    for (const fn of this.listeners) fn(ev);
  }
}
