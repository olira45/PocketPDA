import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AudioControlFrame,
  BusAuditRecord,
  MedalStateLayer,
  PcmSampleRate,
  PocketStationManifest,
  StateLogEntry,
  SyncStatusReport,
  UnifiedBusCapability,
  VaultDomain,
  VaultSlotId,
} from '../src/lib/tinpet-os';
import { TinpetBus } from '../src/lib/tinpet-bus';
import { OfflineDisclosureRouter } from '../src/lib/disclosure-router';
import {
  NmeaGpsAdapter,
  parseNmeaCoordinate,
  verifyNmeaChecksum,
} from '../src/lib/adapters/nmea-gps-adapter';
import {
  AudioSidebandPipe,
  PCM_CHANNEL_MIC_IN,
  PCM_CHANNEL_TTS_OUT,
  createDefaultHalConfig,
  decodePcmFrame,
  encodePcmFrame,
  resamplePcm16,
} from '../src/lib/audio-sideband';

class InMemoryMedalState implements MedalStateLayer {
  public readonly records = new Map<string, { slot: VaultSlotId; domain: VaultDomain; value: unknown }>();
  private seq = 0;

  async read<T>(slot: VaultSlotId, id: string): Promise<T | null> {
    const entry = this.records.get(`${slot}:${id}`);
    return (entry?.value as T) ?? null;
  }

  async write<T>(slot: VaultSlotId, domain: VaultDomain, id: string, value: T): Promise<StateLogEntry<T>> {
    this.seq += 1;
    this.records.set(`${slot}:${id}`, { slot, domain, value });
    return {
      seq: this.seq,
      hlc: `hlc_${this.seq}`,
      slot,
      domain,
      recordId: id,
      op: 'UPSERT',
      payload: value,
      originDeviceId: 'test-device',
      timestamp: Date.now(),
    };
  }

  async tombstone(slot: VaultSlotId, domain: VaultDomain, id: string): Promise<StateLogEntry<never>> {
    this.seq += 1;
    this.records.delete(`${slot}:${id}`);
    return {
      seq: this.seq,
      hlc: `hlc_${this.seq}`,
      slot,
      domain,
      recordId: id,
      op: 'TOMBSTONE',
      originDeviceId: 'test-device',
      timestamp: Date.now(),
    };
  }

  async queryByDomain<T>(slot: VaultSlotId, domain: VaultDomain, limit = 50): Promise<readonly T[]> {
    const out: T[] = [];
    for (const rec of this.records.values()) {
      if (rec.slot === slot && rec.domain === domain) {
        out.push(rec.value as T);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  async syncCloudVault(): Promise<SyncStatusReport> {
    return { transport: 'CLOUDFLARE_DO_VAULT', online: true, pendingPushCount: 0, lastSyncedAt: Date.now(), lastSyncedHlc: null };
  }

  async mountPocketStation(mountPath: string): Promise<PocketStationManifest> {
    return {
      volumeId: 'vol-test',
      label: mountPath,
      totalBytes: 1024,
      freeBytes: 512,
      lastSnapshotHlc: 'hlc_0',
      encryptedVaultPaths: {},
      mountedRooms: [],
    };
  }

  async syncPocketStation(): Promise<SyncStatusReport> {
    return { transport: 'SD_POCKET_STATION', online: true, pendingPushCount: 0, lastSyncedAt: Date.now(), lastSyncedHlc: null };
  }

  async unmountPocketStation(): Promise<void> {}
}

function signNmea(body: string): string {
  let xor = 0;
  for (let i = 0; i < body.length; i += 1) {
    xor ^= body.charCodeAt(i);
  }
  return `$${body}*${xor.toString(16).toUpperCase().padStart(2, '0')}`;
}

test('Tinpet OS Sprint 2: TinpetBus risk gates, schema validation, timeout, redaction & Slot 0 audit ring', async () => {
  const state = new InMemoryMedalState();
  const auditEvents: BusAuditRecord[] = [];
  let online = false;

  const bus = new TinpetBus({
    state,
    initialModality: 'POCKET_PDA',
    isOnline: () => online,
    onAuditRecord: (rec) => auditEvents.push(rec),
  });

  const lockDoor: UnifiedBusCapability<{ pin: number; token?: string }, { locked: boolean }> = {
    address: 'device.front_door.lock',
    sourceKind: 'HARDWARE_TRAIT',
    roomOrDeviceId: 'front_door',
    summary: 'Lock the front door deadbolt.',
    keywords: ['lock', 'door'],
    riskTier: 'ACTUATE_PHYSICAL',
    offlineCapable: true,
    allowedModalities: ['POCKET_PDA'],
    inputSchema: {
      type: 'object',
      properties: {
        pin: { type: 'integer', description: 'Numeric pin' },
        token: { type: 'string', description: 'Auth token' },
      },
      required: ['pin'],
    },
    execute: async () => ({ ok: true, address: 'device.front_door.lock', data: { locked: true }, latencyMs: 0 }),
  };

  const cloudSync: UnifiedBusCapability = {
    address: 'system.cloud.ping',
    sourceKind: 'SYSTEM_SERVICE',
    roomOrDeviceId: 'cloud',
    summary: 'Ping remote cloud service.',
    keywords: ['cloud', 'ping'],
    riskTier: 'EXTERNAL_EGRESS',
    offlineCapable: false,
    allowedModalities: ['POCKET_PDA', 'CAR_DESK'],
    inputSchema: { type: 'object', properties: {} },
    execute: async () => ({ ok: true, address: 'system.cloud.ping', data: { pong: true }, latencyMs: 0 }),
  };

  const slowRead: UnifiedBusCapability = {
    address: 'room.notes.slow_read',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'notes',
    summary: 'Slow read for timeout verification.',
    keywords: ['notes', 'slow'],
    riskTier: 'READ_ONLY',
    offlineCapable: true,
    allowedModalities: ['POCKET_PDA', 'CAR_DESK'],
    inputSchema: { type: 'object', properties: {} },
    execute: async (_args, ctx) =>
      new Promise((resolve) => {
        const t = setTimeout(
          () => resolve({ ok: true, address: 'room.notes.slow_read', data: 'late', latencyMs: 0 }),
          200,
        );
        ctx.abortSignal.addEventListener('abort', () => clearTimeout(t), { once: true });
      }),
  };

  bus.registerCapability(lockDoor);
  bus.registerCapability(cloudSync);
  bus.registerCapability(slowRead);

  // 1. Confirmation gate blocks unconfirmed ACTUATE_PHYSICAL
  const unconfirmed = await bus.dispatch('device.front_door.lock', { pin: 1234, token: 'super-secret' }, 'WEDNESDAY_LOCAL');
  assert.equal(unconfirmed.ok, false);
  assert.equal(unconfirmed.error?.code, 'CONFIRMATION_REQUIRED');
  assert.equal(auditEvents.at(-1)?.argsRedacted.token, '[REDACTED]');
  assert.equal(auditEvents.at(-1)?.argsRedacted.pin, 1234);

  // 2. Schema validation rejects missing or wrong-type arguments
  const badArgs = await bus.dispatch('device.front_door.lock', { pin: 12.5 }, 'USER_URI', { confirmedByUser: true });
  assert.equal(badArgs.ok, false);
  assert.equal(badArgs.error?.code, 'INVALID_ARGS');

  // 3. Confirmed valid actuation succeeds
  const locked = await bus.dispatch<{ locked: boolean }>(
    'device.front_door.lock',
    { pin: 1234, token: 'abc' },
    'USER_URI',
    { confirmedByUser: true },
  );
  assert.equal(locked.ok, true);
  assert.equal(locked.data?.locked, true);

  // 4. Offline capability gate
  const offlineRes = await bus.dispatch('system.cloud.ping', {}, 'USER_URI', { confirmedByUser: true });
  assert.equal(offlineRes.ok, false);
  assert.equal(offlineRes.error?.code, 'OFFLINE_UNAVAILABLE');
  online = true;
  const onlineRes = await bus.dispatch('system.cloud.ping', {}, 'USER_URI', { confirmedByUser: true });
  assert.equal(onlineRes.ok, true);

  // 5. Modality gate
  bus.setModality('CAR_DESK');
  const blockedInCar = await bus.dispatch('device.front_door.lock', { pin: 1234 }, 'USER_URI', { confirmedByUser: true });
  assert.equal(blockedInCar.ok, false);
  assert.equal(blockedInCar.error?.code, 'PERMISSION_DENIED');

  // 6. Timeout abort
  const timedOut = await bus.dispatch('room.notes.slow_read', {}, 'USER_URI', { timeoutMs: 25 });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.error?.code, 'TIMEOUT');
  assert.equal(timedOut.error?.retryable, true);

  // 7. Slot 0 ring buffer caps stored keys at 200 entries
  for (let i = 0; i < 205; i += 1) {
    await bus.dispatch('room.missing.op', {}, 'USER_URI');
  }
  const slot0Audit = await state.queryByDomain<BusAuditRecord>(0, 'bus_audit_log', 500);
  assert.equal(slot0Audit.length, 200);
});

test('Tinpet OS Sprint 2: OfflineDisclosureRouter Tier 0 URIs, Tier 1 room/modality scoring & tool budget', async () => {
  const state = new InMemoryMedalState();
  let isOnline = false;
  const bus = new TinpetBus({ state, isOnline: () => isOnline });

  const caps: UnifiedBusCapability[] = [
    {
      address: 'room.bible.lookup',
      sourceKind: 'SOFTWARE_ROOM',
      roomOrDeviceId: 'bible',
      summary: 'Search scripture passages offline.',
      keywords: ['bible', 'verse', 'scripture', 'psalm'],
      uriPatterns: ['pocketpda://bible?action=read'],
      riskTier: 'READ_ONLY',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK'],
      inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Ref' } } },
      execute: async () => ({ ok: true, address: 'room.bible.lookup', latencyMs: 0 }),
    },
    {
      address: 'device.gps_ublox.get_fix',
      sourceKind: 'HARDWARE_TRAIT',
      roomOrDeviceId: 'gps_ublox',
      summary: 'Read offline GPS speed and coordinates.',
      keywords: ['gps', 'speed', 'location', 'coordinates'],
      uriPatterns: ['geo.offline:*'],
      riskTier: 'READ_ONLY',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK'],
      inputSchema: { type: 'object', properties: {} },
      execute: async () => ({ ok: true, address: 'device.gps_ublox.get_fix', latencyMs: 0 }),
    },
    {
      address: 'room.notes.create',
      sourceKind: 'SOFTWARE_ROOM',
      roomOrDeviceId: 'notes',
      summary: 'Create a local note entry.',
      keywords: ['note', 'write', 'memo'],
      riskTier: 'MUTATE_LOCAL',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK'],
      inputSchema: { type: 'object', properties: {} },
      execute: async () => ({ ok: true, address: 'room.notes.create', latencyMs: 0 }),
    },
    {
      address: 'system.cloud.search',
      sourceKind: 'SYSTEM_SERVICE',
      roomOrDeviceId: 'cloud',
      summary: 'Run online web search for scripture or news.',
      keywords: ['bible', 'search', 'cloud'],
      riskTier: 'EXTERNAL_EGRESS',
      offlineCapable: false,
      allowedModalities: ['POCKET_PDA'],
      inputSchema: { type: 'object', properties: {} },
      execute: async () => ({ ok: true, address: 'system.cloud.search', latencyMs: 0 }),
    },
    {
      address: 'room.calendar.today',
      sourceKind: 'SOFTWARE_ROOM',
      roomOrDeviceId: 'calendar',
      summary: 'Read today schedule items.',
      keywords: ['calendar', 'schedule', 'today'],
      riskTier: 'READ_ONLY',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK'],
      inputSchema: { type: 'object', properties: {} },
      execute: async () => ({ ok: true, address: 'room.calendar.today', latencyMs: 0 }),
    },
  ];

  caps.forEach((c) => bus.registerCapability(c));

  const router = new OfflineDisclosureRouter({
    getCapability: (addr) => bus.getCapability(addr),
    isOnline: () => isOnline,
  });
  router.reindex(bus.listMetadata());

  // Tier 0: direct slash command
  const slashRes = await router.resolve({
    rawInput: '/room.bible.lookup Psalm 23',
    activeRoomId: null,
    modality: 'POCKET_PDA',
  });
  assert.equal(slashRes.matchedTier, 'TIER_0_DETERMINISTIC');
  assert.equal(slashRes.directInvocation?.address, 'room.bible.lookup');
  assert.equal(slashRes.directInvocation?.args.query, 'Psalm 23');

  // Tier 0: wildcard URI pattern
  const uriRes = await router.resolve({
    rawInput: 'geo.offline:35.04,-89.88',
    activeRoomId: null,
    modality: 'CAR_DESK',
  });
  assert.equal(uriRes.matchedTier, 'TIER_0_DETERMINISTIC');
  assert.equal(uriRes.directInvocation?.address, 'device.gps_ublox.get_fix');
  assert.equal(uriRes.directInvocation?.args.target, '35.04,-89.88');

  // Tier 1: offline filter excludes cloud capability & ranks keyword match #1; budget clamped to >= 3
  const offlineIntent = await router.resolve({
    rawInput: 'show me a bible psalm verse',
    activeRoomId: null,
    modality: 'POCKET_PDA',
    maxTools: 1,
  });
  assert.equal(offlineIntent.matchedTier, 'TIER_1_LOCAL_SLM');
  assert.equal(offlineIntent.disclosedCapabilities.length, 3);
  assert.equal(offlineIntent.disclosedCapabilities[0]?.address, 'room.bible.lookup');
  assert.ok(!offlineIntent.disclosedCapabilities.some((c) => c.address === 'system.cloud.search'));

  // Active room boost elevates notes even on empty query
  const roomBoost = await router.resolve({
    rawInput: '',
    activeRoomId: 'notes',
    modality: 'POCKET_PDA',
    maxTools: 4,
  });
  assert.equal(roomBoost.disclosedCapabilities[0]?.address, 'room.notes.create');
});

test('Tinpet OS Sprint 2: NmeaGpsAdapter XOR checksum, HDOP/sat gating, FixAcquired/FixLost & A2UI', async () => {
  // Independent XOR arithmetic check: 'A'(0x41) ^ 'B'(0x42) = 0x03
  assert.equal(verifyNmeaChecksum('$AB*03'), true);
  assert.equal(verifyNmeaChecksum('$AB*04'), false);
  assert.equal(verifyNmeaChecksum('$GPGGA,bad'), false);

  // Coordinate hemisphere conversion: 48°07.038' N = 48.1173, 11°31.000' W = -11.516667
  const lat = parseNmeaCoordinate('4807.038', 'N');
  const lon = parseNmeaCoordinate('01131.000', 'W');
  assert.ok(lat !== null && Math.abs(lat - 48.1173) < 0.0001);
  assert.ok(lon !== null && Math.abs(lon - -11.516667) < 0.0001);
  assert.equal(parseNmeaCoordinate('4899.000', 'N'), null);

  const adapter = new NmeaGpsAdapter();
  const events: string[] = [];
  adapter.onTraitEvent((ev) => events.push(ev.eventName));

  await adapter.start({
    transport: 'USB_SERIAL_NMEA',
    portPath: '/dev/ttyACM0',
    baudRate: 9600,
    maxTrustedHdop: 2.0,
    requireXorChecksum: true,
    fixLostTimeoutMs: 60,
  });

  try {
    // Corrupted checksum must be ignored completely
    adapter.feedLine('$GPGGA,123519,4807.038,N,01131.000,E,1,08,0.9,545.4,M,46.9,M,,*00');
    assert.equal(adapter.getAttributes().hasTrustedFix, false);

    // Valid GGA + RMC split across serial chunks acquires trusted fix
    const goodGga = signNmea('GPGGA,123519,4807.038,N,01131.000,E,1,08,0.9,545.4,M,46.9,M,,');
    const goodRmc = signNmea('GPRMC,123519,A,4807.038,N,01131.000,E,022.4,084.4,230394,003.1,W');
    adapter.feedChunk(goodGga.slice(0, 15));
    adapter.feedChunk(`${goodGga.slice(15)}\r\n${goodRmc}\n`);

    const attrs = adapter.getAttributes();
    assert.equal(attrs.hasTrustedFix, true);
    assert.equal(attrs.fixQuality, 'GPS_3D');
    assert.equal(attrs.satellitesInUse, 8);
    assert.equal(attrs.speedKmh, 41.5);
    assert.deepEqual(events, ['FixAcquired']);

    // Bus capability returns A2UI payload with locked glanceable headline
    const [getFixCap] = adapter.toBusCapabilities();
    const res = await getFixCap.execute(
      {},
      {
        traceId: 'tr-1',
        modality: 'CAR_DESK',
        activeRoomId: null,
        caller: 'USER_URI',
        confirmedByUser: false,
        abortSignal: new AbortController().signal,
      },
    );
    assert.equal(res.ok, true);
    assert.equal(res.ui?.glanceable.badge, '8 SATS');

    // High HDOP (> 2.0) degrades fix and emits FixLost
    const badHdopGga = signNmea('GPGGA,123520,4807.038,N,01131.000,E,1,08,4.5,545.4,M,46.9,M,,');
    adapter.feedLine(badHdopGga);
    assert.equal(adapter.getAttributes().hasTrustedFix, false);
    assert.deepEqual(events, ['FixAcquired', 'FixLost']);

    // Re-acquire and verify watchdog timeout fires FixLost
    adapter.feedLine(goodGga);
    assert.equal(adapter.getAttributes().hasTrustedFix, true);
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(adapter.getAttributes().hasTrustedFix, false);
    assert.equal(events.at(-1), 'FixLost');
  } finally {
    await adapter.stop();
  }
});

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static lastInstance: MockWebSocket | null = null;

  public readyState = MockWebSocket.CONNECTING;
  public binaryType = 'blob';
  public sent: (string | ArrayBuffer)[] = [];
  public onopen: ((ev: Event) => void) | null = null;
  public onerror: ((ev: Event) => void) | null = null;
  public onmessage: ((ev: MessageEvent) => void) | null = null;
  public onclose: ((ev: Event) => void) | null = null;

  constructor(public readonly url: string) {
    MockWebSocket.lastInstance = this;
    queueMicrotask(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.({} as Event);
    });
  }

  send(data: string | ArrayBuffer): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({} as Event);
  }

  emitIncoming(data: string | ArrayBuffer): void {
    this.onmessage?.({ data } as MessageEvent);
  }
}

test('Tinpet OS Sprint 2: AudioSidebandPipe PCM framing, resampler, CAR_DESK HAL & barge-in flush', async () => {
  // 1. PCM frame encode/decode round-trip + invalid frame rejection
  const samples = new Int16Array([0, 1200, -1200, 32767, -32768]);
  const wire = encodePcmFrame(PCM_CHANNEL_MIC_IN, 16000, 42, samples);
  const decoded = decodePcmFrame(wire);
  assert.ok(decoded !== null);
  assert.equal(decoded.channel, PCM_CHANNEL_MIC_IN);
  assert.equal(decoded.sampleRate, 16000);
  assert.equal(decoded.seq, 42);
  assert.deepEqual(Array.from(decoded.pcm16), Array.from(samples));

  const badMagic = wire.slice(0);
  new DataView(badMagic).setUint16(0, 0xdead, false);
  assert.equal(decodePcmFrame(badMagic), null);

  // 2. Resampler 48kHz -> 16kHz downsamples 3:1
  const pcm48 = new Int16Array(48);
  for (let i = 0; i < pcm48.length; i += 1) pcm48[i] = i * 100;
  const pcm16 = resamplePcm16(pcm48, 48000, 16000);
  assert.equal(pcm16.length, 16);

  // 3. Pipe connect + CAR_DESK guardrail enforcement (aecEnabled forced true, unsafe VAD downgraded)
  const pipe = new AudioSidebandPipe({
    endpointUrl: 'ws://127.0.0.1:8787/audio',
    WebSocketImpl: MockWebSocket as unknown as typeof WebSocket,
  });

  const receivedControls: AudioControlFrame[] = [];
  const receivedAudioSeqs: number[] = [];
  pipe.onControl((f) => receivedControls.push(f));
  pipe.onPcmOutput((pcm: Int16Array, rate: PcmSampleRate) => {
    receivedAudioSeqs.push(pcm[0] ?? -1);
    assert.equal(rate, 24000);
  });

  await pipe.connect(
    { id: 'CLOUD_GEMINI_LIVE', direction: 'DUPLEX', sampleRate: 24000 },
    {
      ...createDefaultHalConfig('CAR_DESK'),
      aecEnabled: false,
      bargeInPolicy: 'FULL_DUPLEX_VAD',
    },
  );

  const sock = MockWebSocket.lastInstance;
  assert.ok(sock !== null);
  const negotiate = JSON.parse(sock.sent[0] as string) as Extract<AudioControlFrame, { type: 'SESSION_NEGOTIATE' }>;
  assert.equal(negotiate.type, 'SESSION_NEGOTIATE');
  assert.equal(negotiate.hal.aecEnabled, true);
  assert.equal(negotiate.hal.bargeInPolicy, 'PTT_LATCH_ONLY');

  // 4. Mic chunk resamples 48k -> 16k and encodes with MIC channel; mute latch blocks TX
  pipe.sendPcmChunk(pcm48, 48000);
  const txFrame = decodePcmFrame(sock.sent[1] as ArrayBuffer);
  assert.equal(txFrame?.channel, PCM_CHANNEL_MIC_IN);
  assert.equal(txFrame?.sampleRate, 16000);
  assert.equal(txFrame?.pcm16.length, 16);

  pipe.setModality('CAR_DESK', { hardwareMuteLatched: true });
  const countBeforeMute = sock.sent.length;
  pipe.sendPcmChunk(pcm48, 48000);
  assert.equal(sock.sent.length, countBeforeMute);

  // 5. Barge-in flush drops stale TTS frames with seq <= flushFloorSeq
  sock.emitIncoming(encodePcmFrame(PCM_CHANNEL_TTS_OUT, 24000, 1, new Int16Array([101])));
  sock.emitIncoming(encodePcmFrame(PCM_CHANNEL_TTS_OUT, 24000, 2, new Int16Array([102])));
  pipe.flushPlaybackBuffer('USER_BARGE_IN');
  sock.emitIncoming(encodePcmFrame(PCM_CHANNEL_TTS_OUT, 24000, 2, new Int16Array([999]))); // stale -> dropped
  sock.emitIncoming(encodePcmFrame(PCM_CHANNEL_TTS_OUT, 24000, 3, new Int16Array([103]))); // fresh -> delivered

  assert.deepEqual(receivedAudioSeqs, [101, 102, 103]);

  sock.emitIncoming(
    JSON.stringify({
      type: 'SESSION_READY',
      negotiatedInputRate: 16000,
      negotiatedOutputRate: 24000,
      resamplerActive: true,
    }),
  );
  assert.equal(receivedControls.at(-1)?.type, 'SESSION_READY');

  await pipe.disconnect();
});
