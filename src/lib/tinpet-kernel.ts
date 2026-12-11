/**
 * ============================================================================
 * TINPET OS KERNEL ORCHESTRATOR (5-LAYER RUNTIME BOOT & ADAPTER LIFECYCLE)
 * Target: src/lib/tinpet-kernel.ts
 * ============================================================================
 */

import { AudioSidebandPipe } from './audio-sideband';
import { OfflineDisclosureRouter } from './disclosure-router';
import { PocketMedalState } from './medal-state';
import { TinpetBus } from './tinpet-bus';
import type {
  AudioPipeSlot,
  BusAddress,
  BusAuditRecord,
  BusExecutionContext,
  BusExecutionResult,
  DisclosureResult,
  HardwareDeviceNode,
  HardwareTraitEvent,
  MedalStateLayer,
  ModalityPolicy,
  OSModality,
  ProgressiveDisclosureRouter,
  TinpetKernel,
  TransportAdapter,
  TransportAdapterConfig,
  UnifiedBusCapability,
} from './tinpet-os';

export interface PocketTinpetKernelOptions {
  readonly state?: MedalStateLayer;
  readonly audio?: AudioPipeSlot;
  readonly audioEndpointUrl?: string;
  readonly isOnline?: () => boolean;
  readonly onAuditRecord?: (record: BusAuditRecord) => void;
}

interface MountedAdapterRecord {
  readonly adapter: TransportAdapter<TransportAdapterConfig>;
  readonly unsubscribe: () => void;
  readonly registeredAddresses: readonly BusAddress[];
}

export class PocketTinpetKernel implements TinpetKernel {
  public readonly state: MedalStateLayer;
  public readonly router: ProgressiveDisclosureRouter;
  public readonly audio: AudioPipeSlot;

  private readonly bus: TinpetBus;
  private readonly mountedAdapters = new Map<string, MountedAdapterRecord>();
  private readonly hardwareListeners = new Set<(event: HardwareTraitEvent) => void>();
  private modality: OSModality = 'POCKET_PDA';
  private activeRoomId: string | null = null;
  private booted = false;

  constructor(options: PocketTinpetKernelOptions = {}) {
    this.state = options.state ?? new PocketMedalState();
    this.bus = new TinpetBus({
      state: this.state,
      initialModality: this.modality,
      isOnline: options.isOnline,
      onAuditRecord: options.onAuditRecord,
    });
    this.router = new OfflineDisclosureRouter({
      getCapability: (addr) => this.bus.getCapability(addr),
      isOnline: options.isOnline,
    });
    this.audio =
      options.audio ??
      new AudioSidebandPipe({
        endpointUrl: options.audioEndpointUrl ?? 'ws://127.0.0.1:8787/audio',
      });
  }

  public isBooted(): boolean {
    return this.booted;
  }

  public getModality(): OSModality {
    return this.modality;
  }

  public setActiveRoom(roomId: string | null): void {
    this.activeRoomId = roomId;
    this.bus.setActiveRoom(roomId);
  }

  public listHardwareDevices(): readonly HardwareDeviceNode[] {
    const out: HardwareDeviceNode[] = [];
    for (const entry of this.mountedAdapters.values()) {
      out.push(...entry.adapter.getDevices());
    }
    return out;
  }

  public async boot(initialModality: OSModality): Promise<void> {
    this.modality = initialModality;
    this.bus.setModality(initialModality);
    this.applyAudioModality(initialModality, false);
    this.registerSystemCapabilities();
    this.router.reindex(this.bus.listMetadata());
    this.booted = true;
  }

  public async setModality(modality: OSModality): Promise<void> {
    const changed = this.modality !== modality;
    this.modality = modality;
    this.bus.setModality(modality);
    this.applyAudioModality(modality, changed);
  }

  public getPolicy(): ModalityPolicy {
    return this.bus.getPolicy();
  }

  public registerCapability(capability: UnifiedBusCapability): void {
    this.bus.registerCapability(capability);
    this.router.reindex(this.bus.listMetadata());
  }

  public async mountAdapter<TConfig extends TransportAdapterConfig>(
    adapter: TransportAdapter<TConfig>,
    config: TConfig,
  ): Promise<void> {
    if (this.mountedAdapters.has(adapter.id)) {
      await this.unmountAdapter(adapter.id);
    }

    const unsubscribe = adapter.onTraitEvent((event) => {
      for (const listener of this.hardwareListeners) {
        listener(event);
      }
    });

    try {
      await adapter.start(config);
    } catch (err) {
      unsubscribe();
      throw err;
    }

    const caps = adapter.toBusCapabilities();
    const registeredAddresses: BusAddress[] = [];
    for (const cap of caps) {
      this.bus.registerCapability(cap);
      registeredAddresses.push(cap.address);
    }

    this.mountedAdapters.set(adapter.id, {
      adapter: adapter as unknown as TransportAdapter<TransportAdapterConfig>,
      unsubscribe,
      registeredAddresses,
    });

    this.router.reindex(this.bus.listMetadata());
  }

  public async unmountAdapter(adapterId: string): Promise<void> {
    const entry = this.mountedAdapters.get(adapterId);
    if (!entry) return;
    entry.unsubscribe();
    await entry.adapter.stop();
    this.bus.unregisterByPrefix(`device.${adapterId}.`);
    this.mountedAdapters.delete(adapterId);
    this.router.reindex(this.bus.listMetadata());
  }

  public async dispatch<TData = unknown>(
    address: BusAddress,
    args: Record<string, unknown>,
    caller: BusExecutionContext['caller'],
    options?: { confirmedByUser?: boolean; timeoutMs?: number },
  ): Promise<BusExecutionResult<TData>> {
    return this.bus.dispatch<TData>(address, args, caller, options);
  }

  public async resolveAndDispatch<TData = unknown>(
    rawInput: string,
    caller: BusExecutionContext['caller'] = 'USER_URI',
    options?: { confirmedByUser?: boolean; timeoutMs?: number; maxTools?: number },
  ): Promise<{ disclosure: DisclosureResult; result?: BusExecutionResult<TData> }> {
    const policy = this.getPolicy();
    const disclosure = await this.router.resolve({
      rawInput,
      activeRoomId: this.activeRoomId,
      modality: this.modality,
      maxTools: options?.maxTools ?? policy.maxDisclosedTools,
    });

    if (disclosure.matchedTier === 'TIER_0_DETERMINISTIC' && disclosure.directInvocation) {
      const result = await this.dispatch<TData>(
        disclosure.directInvocation.address,
        disclosure.directInvocation.args,
        caller,
        { confirmedByUser: options?.confirmedByUser, timeoutMs: options?.timeoutMs },
      );
      return { disclosure, result };
    }

    return { disclosure };
  }

  public onHardwareEvent(listener: (event: HardwareTraitEvent) => void): () => void {
    this.hardwareListeners.add(listener);
    return () => {
      this.hardwareListeners.delete(listener);
    };
  }

  public async shutdown(): Promise<void> {
    const adapterIds = Array.from(this.mountedAdapters.keys());
    for (const id of adapterIds) {
      await this.unmountAdapter(id);
    }
    this.hardwareListeners.clear();
    await this.audio.disconnect();
    this.booted = false;
  }

  private applyAudioModality(modality: OSModality, flushOnSwitch: boolean): void {
    if (flushOnSwitch) {
      this.audio.flushPlaybackBuffer('MODALITY_CHANGE');
    }
    if (this.audio instanceof AudioSidebandPipe) {
      this.audio.setModality(modality);
    }
  }

  private registerSystemCapabilities(): void {
    const statusCap: UnifiedBusCapability<
      Record<string, never>,
      { booted: boolean; modality: OSModality; policy: ModalityPolicy; deviceCount: number }
    > = {
      address: 'system.kernel.status',
      sourceKind: 'SYSTEM_SERVICE',
      roomOrDeviceId: 'kernel',
      summary: 'Read active Tinpet OS kernel modality, policy, and mounted hardware count.',
      keywords: ['kernel', 'status', 'modality', 'tinpet', 'system'],
      uriPatterns: ['tinpet://status'],
      riskTier: 'READ_ONLY',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK', 'HEADLESS_VOICE', 'POCKET_STATION_DOCK'],
      inputSchema: { type: 'object', properties: {}, required: [] },
      execute: async () => {
        const data = {
          booted: this.booted,
          modality: this.modality,
          policy: this.getPolicy(),
          deviceCount: this.listHardwareDevices().length,
        };
        return {
          ok: true,
          address: 'system.kernel.status',
          data,
          ui: {
            cardType: 'system.status',
            spoken: `Tinpet OS is running in ${this.modality.replace(/_/g, ' ').toLowerCase()} mode with ${data.deviceCount} hardware devices.`,
            glanceable: {
              headline: this.modality,
              subline: `${data.deviceCount} mounted device${data.deviceCount === 1 ? '' : 's'}`,
              badge: this.booted ? 'ONLINE' : 'BOOTING',
            },
            rich: { component: 'KernelStatusCard', props: data },
          },
          latencyMs: 0,
        };
      },
    };

    const setModalityCap: UnifiedBusCapability<{ modality: OSModality }, { modality: OSModality }> = {
      address: 'system.kernel.set_modality',
      sourceKind: 'SYSTEM_SERVICE',
      roomOrDeviceId: 'kernel',
      summary: 'Switch active Tinpet OS modality (POCKET_PDA, CAR_DESK, HEADLESS_VOICE, POCKET_STATION_DOCK).',
      keywords: ['modality', 'car', 'desk', 'voice', 'dock', 'mode'],
      riskTier: 'MUTATE_LOCAL',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK', 'HEADLESS_VOICE', 'POCKET_STATION_DOCK'],
      inputSchema: {
        type: 'object',
        properties: {
          modality: {
            type: 'string',
            description: 'Target OS modality',
            enum: ['POCKET_PDA', 'CAR_DESK', 'HEADLESS_VOICE', 'POCKET_STATION_DOCK'],
          },
        },
        required: ['modality'],
      },
      execute: async (args) => {
        await this.setModality(args.modality);
        return {
          ok: true,
          address: 'system.kernel.set_modality',
          data: { modality: this.modality },
          latencyMs: 0,
        };
      },
    };

    this.bus.registerCapability(statusCap);
    this.bus.registerCapability(setModalityCap);
  }
}
