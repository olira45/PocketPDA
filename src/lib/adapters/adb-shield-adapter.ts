/**
 * ============================================================================
 * NVIDIA SHIELD TV ADB-OVER-IP TRANSPORT ADAPTER
 * Target: src/lib/adapters/adb-shield-adapter.ts
 * ============================================================================
 */

import type {
  AdbShieldAdapterConfig,
  BusExecutionResult,
  HardwareDeviceNode,
  HardwareTraitEvent,
  TransportAdapter,
  UnifiedBusCapability,
} from '../tinpet-os';

export type ShieldDpadKey = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'CENTER' | 'BACK' | 'HOME';

const DPAD_KEYCODE_MAP: Readonly<Record<ShieldDpadKey, number>> = {
  UP: 19,
  DOWN: 20,
  LEFT: 21,
  RIGHT: 22,
  CENTER: 23,
  BACK: 4,
  HOME: 3,
};

export interface AdbTransportBridge {
  connect(host: string, port: number): Promise<boolean>;
  disconnect(host: string, port: number): Promise<void>;
  shell(host: string, port: number, command: string): Promise<{ ok: boolean; stdout: string }>;
}

const DEFAULT_HTTP_ADB_BRIDGE: AdbTransportBridge = {
  async connect(host, port) {
    try {
      const res = await fetch(`http://${host}:${port}/adb/ping`, { method: 'GET' });
      return res.ok;
    } catch {
      return false;
    }
  },
  async disconnect() {},
  async shell(host, port, command) {
    const res = await fetch(`http://${host}:${port}/adb/shell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command }),
    });
    const stdout = await res.text();
    return { ok: res.ok, stdout };
  },
};

export class AdbShieldAdapter implements TransportAdapter<AdbShieldAdapterConfig> {
  public readonly id = 'shield_tv';
  public readonly transport = 'ADB_IP' as const;

  private readonly bridge: AdbTransportBridge;
  private readonly listeners = new Set<(event: HardwareTraitEvent) => void>();
  private config: AdbShieldAdapterConfig | null = null;
  private online = false;
  private activePackage = 'com.olira45.pocketlibrary';

  constructor(bridge: AdbTransportBridge = DEFAULT_HTTP_ADB_BRIDGE) {
    this.bridge = bridge;
  }

  public async start(config: AdbShieldAdapterConfig): Promise<void> {
    this.config = config;
    this.online = await this.bridge.connect(config.host, config.port);
    this.emitEvent('trait.media_tv', this.online ? 'ShieldConnected' : 'ShieldOffline', {
      host: config.host,
      port: config.port,
      online: this.online,
    });
  }

  public async stop(): Promise<void> {
    if (this.config) {
      await this.bridge.disconnect(this.config.host, this.config.port);
    }
    this.online = false;
    this.emitEvent('trait.media_tv', 'ShieldDisconnected', {});
  }

  public getDevices(): readonly HardwareDeviceNode[] {
    return [
      {
        id: this.id,
        roomId: 'room.living_room',
        primaryDeviceType: 'ANDROID_TV_SHIELD',
        transport: this.transport,
        online: this.online,
        traits: [
          {
            clusterId: 'trait.media_tv',
            attributes: {
              host: this.config?.host ?? '',
              port: this.config?.port ?? 5555,
              activePackage: this.activePackage,
              online: this.online,
            },
            commandNames: ['status', 'launch_pocket_pda', 'send_dpad'],
            eventNames: ['ShieldConnected', 'ShieldDisconnected', 'AppLaunched'],
          },
        ],
      },
    ];
  }

  public toBusCapabilities(): readonly UnifiedBusCapability[] {
    const statusCap: UnifiedBusCapability<
      Record<string, never>,
      { online: boolean; host: string; port: number; activePackage: string }
    > = {
      address: 'device.shield_tv.status',
      sourceKind: 'HARDWARE_TRAIT',
      roomOrDeviceId: this.id,
      summary: 'Check Nvidia Shield TV ADB-over-IP connection status and active app.',
      keywords: ['shield', 'tv', 'adb', 'status', 'living room'],
      riskTier: 'READ_ONLY',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK'],
      inputSchema: { type: 'object', properties: {}, required: [] },
      execute: async (): Promise<
        BusExecutionResult<{ online: boolean; host: string; port: number; activePackage: string }>
      > => {
        const data = {
          online: this.online,
          host: this.config?.host ?? 'unconfigured',
          port: this.config?.port ?? 5555,
          activePackage: this.activePackage,
        };
        return {
          ok: true,
          address: 'device.shield_tv.status',
          data,
          ui: {
            cardType: 'device.shield_tv.status',
            spoken: this.online
              ? `Nvidia Shield TV is online at ${data.host}.`
              : 'Nvidia Shield TV is offline.',
            glanceable: {
              headline: this.online ? 'Shield TV Online' : 'Shield TV Offline',
              subline: `${data.host}:${data.port}`,
              badge: this.online ? 'ADB_IP' : 'OFFLINE',
            },
          },
          latencyMs: 0,
        };
      },
    };

    const launchCap: UnifiedBusCapability<{ packageName?: string }, { launched: string }> = {
      address: 'device.shield_tv.launch_pocket_pda',
      sourceKind: 'HARDWARE_TRAIT',
      roomOrDeviceId: this.id,
      summary: 'Launch Pocket PDA (or another Leanback package) on Nvidia Shield TV.',
      keywords: ['shield', 'launch', 'open', 'tv', 'pocket pda'],
      riskTier: 'ACTUATE_PHYSICAL',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK'],
      inputSchema: {
        type: 'object',
        properties: {
          packageName: { type: 'string', description: 'Android package name (default com.olira45.pocketlibrary)' },
        },
        required: [],
      },
      execute: async (args): Promise<BusExecutionResult<{ launched: string }>> => {
        if (!this.config || !this.online) {
          return {
            ok: false,
            address: 'device.shield_tv.launch_pocket_pda',
            error: { code: 'HARDWARE_OFFLINE', message: 'Shield TV is not connected.', retryable: true },
            latencyMs: 0,
          };
        }
        const pkg =
          typeof args.packageName === 'string' && args.packageName.trim()
            ? args.packageName.trim()
            : 'com.olira45.pocketlibrary';
        const res = await this.bridge.shell(
          this.config.host,
          this.config.port,
          `monkey -p ${pkg} -c android.intent.category.LEANBACK_LAUNCHER 1`,
        );
        if (!res.ok) {
          return {
            ok: false,
            address: 'device.shield_tv.launch_pocket_pda',
            error: { code: 'INTERNAL_ERROR', message: res.stdout || 'ADB launch failed', retryable: true },
            latencyMs: 0,
          };
        }
        this.activePackage = pkg;
        this.emitEvent('trait.media_tv', 'AppLaunched', { packageName: pkg });
        return {
          ok: true,
          address: 'device.shield_tv.launch_pocket_pda',
          data: { launched: pkg },
          ui: {
            cardType: 'device.shield_tv.launch',
            spoken: `Launched ${pkg} on Nvidia Shield TV.`,
            glanceable: { headline: 'Launched on TV', subline: pkg, badge: 'SHIELD TV' },
          },
          latencyMs: 0,
        };
      },
    };

    const dpadCap: UnifiedBusCapability<{ key: ShieldDpadKey }, { key: ShieldDpadKey; keycode: number }> = {
      address: 'device.shield_tv.send_dpad',
      sourceKind: 'HARDWARE_TRAIT',
      roomOrDeviceId: this.id,
      summary: 'Send a D-Pad navigation key event to Nvidia Shield TV.',
      keywords: ['shield', 'dpad', 'remote', 'navigate', 'tv'],
      riskTier: 'ACTUATE_PHYSICAL',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK'],
      inputSchema: {
        type: 'object',
        properties: {
          key: {
            type: 'string',
            description: 'D-Pad key',
            enum: ['UP', 'DOWN', 'LEFT', 'RIGHT', 'CENTER', 'BACK', 'HOME'],
          },
        },
        required: ['key'],
      },
      execute: async (args): Promise<BusExecutionResult<{ key: ShieldDpadKey; keycode: number }>> => {
        if (!this.config || !this.online) {
          return {
            ok: false,
            address: 'device.shield_tv.send_dpad',
            error: { code: 'HARDWARE_OFFLINE', message: 'Shield TV is not connected.', retryable: true },
            latencyMs: 0,
          };
        }
        const keycode = DPAD_KEYCODE_MAP[args.key];
        const res = await this.bridge.shell(
          this.config.host,
          this.config.port,
          `input keyevent ${keycode}`,
        );
        return {
          ok: res.ok,
          address: 'device.shield_tv.send_dpad',
          data: { key: args.key, keycode },
          latencyMs: 0,
        };
      },
    };

    return [statusCap, launchCap, dpadCap];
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
