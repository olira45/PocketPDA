/**
 * ============================================================================
 * TINPET OS KERNEL CONTRACT ("MEDABOTS" 5-LAYER SKELETON)
 * Target: src/lib/tinpet-os.ts
 * Zero-dependency TypeScript contracts for Sprint 2+
 * ============================================================================
 */

export type UnixMs = number;
export type ISODateString = string;
export type Base64String = string;

export type OSModality =
  | 'POCKET_PDA'
  | 'CAR_DESK'
  | 'HEADLESS_VOICE'
  | 'POCKET_STATION_DOCK'
  | 'SHIELD_TV_10FT';

export type BusNamespace = 'room' | 'device' | 'system';
export type BusAddress = `${BusNamespace}.${string}.${string}`;

export type PermissionRiskTier =
  | 'READ_ONLY'
  | 'MUTATE_LOCAL'
  | 'ACTUATE_PHYSICAL'
  | 'EXTERNAL_EGRESS';

export interface JsonSchemaObject {
  readonly type: 'object';
  readonly properties: Record<
    string,
    {
      readonly type: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
      readonly description: string;
      readonly enum?: readonly (string | number)[];
      readonly default?: unknown;
    }
  >;
  readonly required?: readonly string[];
}

export interface ModalityPolicy {
  readonly modality: OSModality;
  readonly allowCloudFallback: boolean;
  readonly maxDisclosedTools: number;
  readonly requireConfirmationFor: readonly PermissionRiskTier[];
  readonly maxA2UICardDensity: 'spoken' | 'glanceable' | 'rich';
}

export type VaultSlotId =
  | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export type VaultDomain =
  | 'bible_highlights'
  | 'notes'
  | 'lexicon_cache'
  | 'library_index'
  | 'offline_maps_meta'
  | 'wednesday_memory'
  | 'hardware_registry'
  | 'bus_audit_log'
  | 'custom';

export interface EncryptedVaultRecord {
  readonly id: string;
  readonly slot: VaultSlotId;
  readonly domain: VaultDomain;
  readonly hlc: string;
  readonly updatedAt: UnixMs;
  readonly tombstone: boolean;
  readonly iv: Base64String;
  readonly ciphertext: Base64String;
  readonly keyVersion: number;
}

export interface StateLogEntry<TPayload = unknown> {
  readonly seq: number;
  readonly hlc: string;
  readonly slot: VaultSlotId;
  readonly domain: VaultDomain;
  readonly recordId: string;
  readonly op: 'UPSERT' | 'TOMBSTONE' | 'COMPACT';
  readonly payload?: TPayload;
  readonly originDeviceId: string;
  readonly timestamp: UnixMs;
}

export interface PocketStationManifest {
  readonly volumeId: string;
  readonly label: string;
  readonly totalBytes: number;
  readonly freeBytes: number;
  readonly lastSnapshotHlc: string;
  readonly encryptedVaultPaths: Partial<Record<VaultSlotId, string>>;
  readonly mountedRooms: readonly string[];
}

export type SyncTransportKind =
  | 'INDEXED_DB_SHARD'
  | 'CLOUDFLARE_DO_VAULT'
  | 'SD_POCKET_STATION';

export interface SyncStatusReport {
  readonly transport: SyncTransportKind;
  readonly online: boolean;
  readonly pendingPushCount: number;
  readonly lastSyncedAt: UnixMs | null;
  readonly lastSyncedHlc: string | null;
}

export interface MedalStateLayer {
  read<T>(slot: VaultSlotId, id: string): Promise<T | null>;
  write<T>(slot: VaultSlotId, domain: VaultDomain, id: string, value: T): Promise<StateLogEntry<T>>;
  tombstone(slot: VaultSlotId, domain: VaultDomain, id: string): Promise<StateLogEntry<never>>;
  queryByDomain<T>(slot: VaultSlotId, domain: VaultDomain, limit?: number): Promise<readonly T[]>;
  syncCloudVault(slots?: readonly VaultSlotId[]): Promise<SyncStatusReport>;
  mountPocketStation(mountPath: string): Promise<PocketStationManifest>;
  syncPocketStation(direction: 'PUSH' | 'PULL' | 'BIDIRECTIONAL'): Promise<SyncStatusReport>;
  unmountPocketStation(): Promise<void>;
}

export interface A2UIPayload<TRichProps = unknown> {
  readonly cardType: string;
  readonly spoken: string;
  readonly glanceable: {
    readonly headline: string;
    readonly subline?: string;
    readonly badge?: string;
    readonly primaryAction?: {
      readonly label: string;
      readonly address: BusAddress;
      readonly args?: Record<string, unknown>;
    };
  };
  readonly rich?: {
    readonly component: string;
    readonly props: TRichProps;
  };
}

export interface CapabilityMetadata {
  readonly address: BusAddress;
  readonly sourceKind: 'SOFTWARE_ROOM' | 'HARDWARE_TRAIT' | 'SYSTEM_SERVICE';
  readonly roomOrDeviceId: string;
  readonly summary: string;
  readonly keywords: readonly string[];
  readonly uriPatterns?: readonly string[];
  readonly riskTier: PermissionRiskTier;
  readonly offlineCapable: boolean;
  readonly allowedModalities: readonly OSModality[];
}

export interface UnifiedBusCapability<
  TArgs extends Record<string, unknown> = Record<string, unknown>,
  TResult = unknown,
> extends CapabilityMetadata {
  readonly inputSchema: JsonSchemaObject;
  execute(
    args: TArgs,
    ctx: BusExecutionContext,
  ): Promise<BusExecutionResult<TResult>>;
}

export interface BusExecutionContext {
  readonly traceId: string;
  readonly modality: OSModality;
  readonly activeRoomId: string | null;
  readonly caller: 'USER_URI' | 'WEDNESDAY_LOCAL' | 'CLOUD_AGENT' | 'HARDWARE_EVENT';
  readonly confirmedByUser: boolean;
  readonly abortSignal: AbortSignal;
}

export interface BusExecutionResult<TData = unknown> {
  readonly ok: boolean;
  readonly address: BusAddress;
  readonly data?: TData;
  readonly ui?: A2UIPayload;
  readonly error?: {
    readonly code:
      | 'PERMISSION_DENIED'
      | 'CONFIRMATION_REQUIRED'
      | 'OFFLINE_UNAVAILABLE'
      | 'INVALID_ARGS'
      | 'HARDWARE_OFFLINE'
      | 'TIMEOUT'
      | 'INTERNAL_ERROR';
    readonly message: string;
    readonly retryable: boolean;
  };
  readonly latencyMs: number;
}

export interface BusAuditRecord {
  readonly traceId: string;
  readonly timestamp: UnixMs;
  readonly caller: BusExecutionContext['caller'];
  readonly modality: OSModality;
  readonly address: BusAddress;
  readonly riskTier: PermissionRiskTier;
  readonly argsRedacted: Record<string, unknown>;
  readonly ok: boolean;
  readonly errorCode?: string;
  readonly latencyMs: number;
}

export type InferenceTier =
  | 'TIER_0_DETERMINISTIC'
  | 'TIER_1_LOCAL_SLM'
  | 'TIER_2_CLOUD_PLUGIN';

export interface DisclosureQuery {
  readonly rawInput: string;
  readonly activeRoomId: string | null;
  readonly modality: OSModality;
  readonly maxTools?: number;
}

export interface DisclosureResult {
  readonly matchedTier: InferenceTier;
  readonly directInvocation?: {
    readonly address: BusAddress;
    readonly args: Record<string, unknown>;
  };
  readonly disclosedCapabilities: readonly Pick<
    UnifiedBusCapability,
    'address' | 'summary' | 'inputSchema' | 'riskTier'
  >[];
  readonly totalIndexedCount: number;
  readonly filterLatencyMs: number;
}

export interface ProgressiveDisclosureRouter {
  reindex(capabilities: readonly CapabilityMetadata[]): void;
  resolve(query: DisclosureQuery): Promise<DisclosureResult>;
}

export type PcmSampleRate = 16000 | 22050 | 24000 | 48000;

export type VoiceEngineProfile =
  | { readonly id: 'LOCAL_STT_WHISPER'; readonly direction: 'IN'; readonly sampleRate: 16000 }
  | { readonly id: 'LOCAL_TTS_PIPER'; readonly direction: 'OUT'; readonly sampleRate: 22050 }
  | { readonly id: 'ANDROID_TTS'; readonly direction: 'OUT'; readonly sampleRate: 24000 }
  | { readonly id: 'OFFLINE_VOICE_DUPLEX'; readonly direction: 'DUPLEX'; readonly sampleRate: 24000 };

export interface AudioHalConfig {
  readonly modality: OSModality;
  readonly aecEnabled: boolean;
  readonly noiseSuppression: boolean;
  readonly autoGainControl: boolean;
  readonly bargeInPolicy:
    | 'FULL_DUPLEX_VAD'
    | 'PTT_LATCH_ONLY'
    | 'HALF_DUPLEX_LOCKOUT';
  readonly hardwareMuteLatched: boolean;
}

export const PCM_FRAME_MAGIC = 0x5450 as const;

export const PCM_SAMPLE_RATE_CODE: Readonly<Record<PcmSampleRate, number>> = {
  16000: 1,
  22050: 2,
  24000: 3,
  48000: 4,
};

export type AudioControlFrame =
  | {
      readonly type: 'SESSION_NEGOTIATE';
      readonly inputRate: PcmSampleRate;
      readonly outputRate: PcmSampleRate;
      readonly hal: AudioHalConfig;
    }
  | {
      readonly type: 'SESSION_READY';
      readonly negotiatedInputRate: PcmSampleRate;
      readonly negotiatedOutputRate: PcmSampleRate;
      readonly resamplerActive: boolean;
    }
  | {
      readonly type: 'VAD_START';
      readonly timestamp: UnixMs;
      readonly confidence: number;
    }
  | {
      readonly type: 'SPEECH_END';
      readonly timestamp: UnixMs;
      readonly durationMs: number;
    }
  | {
      readonly type: 'INTERRUPT_FLUSH';
      readonly reason: 'USER_BARGE_IN' | 'PTT_PRESSED' | 'MODALITY_CHANGE' | 'ERROR';
      readonly flushUpToSeq: number;
    }
  | {
      readonly type: 'TOOL_CALL_PENDING';
      readonly traceId: string;
      readonly address: BusAddress;
      readonly spokenFiller?: string;
    }
  | {
      readonly type: 'A2UI_STREAM';
      readonly traceId: string;
      readonly payload: A2UIPayload;
    }
  | {
      readonly type: 'HAL_MUTE_STATE';
      readonly micMuted: boolean;
      readonly source: 'HARDWARE_LATCH' | 'CAR_DESK_POLICY' | 'USER';
    };

export interface AudioPipeSlot {
  connect(engine: VoiceEngineProfile, hal: AudioHalConfig): Promise<void>;
  sendPcmChunk(pcm16: Int16Array, sampleRate: PcmSampleRate): void;
  sendControl(frame: AudioControlFrame): void;
  flushPlaybackBuffer(reason: Extract<AudioControlFrame, { type: 'INTERRUPT_FLUSH' }>['reason']): void;
  onControl(handler: (frame: AudioControlFrame) => void): () => void;
  onPcmOutput(handler: (pcm16: Int16Array, sampleRate: PcmSampleRate) => void): () => void;
  disconnect(): Promise<void>;
}

export interface HardwareStructure {
  readonly id: string;
  readonly name: string;
  readonly rooms: readonly HardwareRoom[];
}

export interface HardwareRoom {
  readonly id: string;
  readonly structureId: string;
  readonly name: string;
  readonly deviceIds: readonly string[];
}

export type TransportKind =
  | 'USB_SERIAL_NMEA'
  | 'ADB_IP'
  | 'LOCAL_FS_CARTRIDGE'
  | 'MATTER_THREAD'
  | 'GOOGLE_HOME_BRIDGE';

export interface TraitDefinition<
  TAttrs extends Record<string, unknown> = Record<string, unknown>,
  TEventName extends string = string,
> {
  readonly clusterId: string;
  readonly attributes: TAttrs;
  readonly commandNames: readonly string[];
  readonly eventNames: readonly TEventName[];
}

export interface HardwareDeviceNode {
  readonly id: string;
  readonly roomId: string;
  readonly primaryDeviceType: string;
  readonly secondaryDeviceTypes?: readonly string[];
  readonly transport: TransportKind;
  readonly online: boolean;
  readonly traits: readonly TraitDefinition[];
}

export interface HardwareTraitEvent<TPayload = Record<string, unknown>> {
  readonly deviceId: string;
  readonly clusterId: string;
  readonly eventName: string;
  readonly timestamp: UnixMs;
  readonly payload: TPayload;
}

export interface GpsLocationTraitAttributes {
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly altitudeMeters: number | null;
  readonly speedKmh: number | null;
  readonly headingDeg: number | null;
  readonly satellitesInUse: number;
  readonly hdop: number;
  readonly xorChecksumValid: boolean;
  readonly fixQuality: 'NO_FIX' | 'GPS_2D' | 'GPS_3D' | 'DGPS';
  readonly hasTrustedFix: boolean;
  readonly lastFixAt: UnixMs | null;
}

export interface NmeaAdapterConfig {
  readonly transport: 'USB_SERIAL_NMEA';
  readonly portPath: string;
  readonly baudRate: 9600 | 38400 | 115200;
  readonly maxTrustedHdop: number;
  readonly requireXorChecksum: true;
  readonly fixLostTimeoutMs: number;
}

export interface AdbShieldAdapterConfig {
  readonly transport: 'ADB_IP';
  readonly host: string;
  readonly port: number;
  readonly deviceSerial?: string;
}

export interface PocketStationAdapterConfig {
  readonly transport: 'LOCAL_FS_CARTRIDGE';
  readonly mountPoint: string;
  readonly expectedVolumeLabel?: string;
}

export interface MatterThreadAdapterConfig {
  readonly transport: 'MATTER_THREAD';
  readonly fabricId: string;
  readonly nodeId: string;
  readonly threadBorderRouterIp?: string;
}

export type TransportAdapterConfig =
  | NmeaAdapterConfig
  | AdbShieldAdapterConfig
  | PocketStationAdapterConfig
  | MatterThreadAdapterConfig;

export interface TransportAdapter<TConfig extends TransportAdapterConfig = TransportAdapterConfig> {
  readonly id: string;
  readonly transport: TConfig['transport'];
  start(config: TConfig): Promise<void>;
  stop(): Promise<void>;
  getDevices(): readonly HardwareDeviceNode[];
  toBusCapabilities(): readonly UnifiedBusCapability[];
  onTraitEvent(listener: (event: HardwareTraitEvent) => void): () => void;
}

export interface TinpetKernel {
  readonly state: MedalStateLayer;
  readonly router: ProgressiveDisclosureRouter;
  readonly audio: AudioPipeSlot;
  boot(initialModality: OSModality): Promise<void>;
  setModality(modality: OSModality): Promise<void>;
  getPolicy(): ModalityPolicy;
  registerCapability(capability: UnifiedBusCapability): void;
  mountAdapter<TConfig extends TransportAdapterConfig>(
    adapter: TransportAdapter<TConfig>,
    config: TConfig,
  ): Promise<void>;
  dispatch<TData = unknown>(
    address: BusAddress,
    args: Record<string, unknown>,
    caller: BusExecutionContext['caller'],
    options?: { confirmedByUser?: boolean; timeoutMs?: number },
  ): Promise<BusExecutionResult<TData>>;
  onHardwareEvent(listener: (event: HardwareTraitEvent) => void): () => void;
  shutdown(): Promise<void>;
}
