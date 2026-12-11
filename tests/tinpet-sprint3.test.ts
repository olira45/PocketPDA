import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_LIVE_SYNC_SLOTS, type LiveSyncSlotId } from '../src/lib/live-sync';
import { PocketMedalState, VAULT_SLOT_TO_LIVE_SYNC } from '../src/lib/medal-state';
import { PocketTinpetKernel } from '../src/lib/tinpet-kernel';
import { NmeaGpsAdapter } from '../src/lib/adapters/nmea-gps-adapter';
import type {
  BusAuditRecord,
  GpsLocationTraitAttributes,
  HardwareTraitEvent,
  VaultSlotId,
} from '../src/lib/tinpet-os';

function signNmea(body: string): string {
  let xor = 0;
  for (let i = 0; i < body.length; i += 1) {
    xor ^= body.charCodeAt(i);
  }
  return `$${body}*${xor.toString(16).toUpperCase().padStart(2, '0')}`;
}

test('Tinpet OS Sprint 3: PocketMedalState 14-slot bijection, HLC tombstones, cloud sync & Pocket Station cartridge', async () => {
  // 1. Verify exact 14-slot bijection with ALL_LIVE_SYNC_SLOTS
  const slotIds: VaultSlotId[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  assert.equal(ALL_LIVE_SYNC_SLOTS.length, 14);
  for (const id of slotIds) {
    assert.equal(VAULT_SLOT_TO_LIVE_SYNC[id], ALL_LIVE_SYNC_SLOTS[id]);
  }

  const syncedBatches: LiveSyncSlotId[][] = [];
  const stateA = new PocketMedalState({
    storageKey: 'test-medal-a',
    deviceId: 'devA',
    persistToLocalStorage: true,
    cloudBridge: {
      async syncSlots(slots) {
        syncedBatches.push([...slots]);
        return { online: true, syncedAt: 1700000000000 };
      },
    },
  });

  // 2. Write, monotonic HLC ordering, domain query & tombstone hiding
  const e1 = await stateA.write(3, 'notes', 'note-1', { title: 'Morning Psalm' });
  const e2 = await stateA.write(3, 'notes', 'note-2', { title: 'Sprint 3 Plan' });
  assert.ok(e2.hlc > e1.hlc, 'HLC must be strictly monotonic');
  assert.deepEqual(await stateA.read<{ title: string }>(3, 'note-1'), { title: 'Morning Psalm' });

  const notes = await stateA.queryByDomain<{ title: string }>(3, 'notes');
  assert.equal(notes.length, 2);

  const tomb = await stateA.tombstone(3, 'notes', 'note-1');
  assert.equal(tomb.op, 'TOMBSTONE');
  assert.equal(await stateA.read(3, 'note-1'), null);
  assert.equal((await stateA.queryByDomain(3, 'notes')).length, 1);

  // 3. Persistence rehydration into a fresh instance
  const rehydrated = new PocketMedalState({
    storageKey: 'test-medal-a',
    deviceId: 'devA',
    persistToLocalStorage: true,
  });
  assert.equal(await rehydrated.read(3, 'note-1'), null);
  assert.deepEqual(await rehydrated.read<{ title: string }>(3, 'note-2'), { title: 'Sprint 3 Plan' });

  // 4. Cloud vault sync maps VaultSlotId 3 -> 'pda-notes' and clears dirty queue
  assert.deepEqual(stateA.getPendingDirtySlots(), [3]);
  const cloudReport = await stateA.syncCloudVault();
  assert.equal(cloudReport.transport, 'CLOUDFLARE_DO_VAULT');
  assert.equal(cloudReport.online, true);
  assert.equal(cloudReport.pendingPushCount, 0);
  assert.deepEqual(syncedBatches[0], ['pda-notes']);

  // 5. Pocket Station cartridge mount, push/pull & unmount
  const manifest = await stateA.mountPocketStation('/mnt/pocket-station');
  assert.equal(manifest.label, '/mnt/pocket-station');

  const pushReport = await stateA.syncPocketStation('PUSH');
  assert.equal(pushReport.transport, 'SD_POCKET_STATION');
  assert.ok(stateA.getMountedManifest()?.encryptedVaultPaths[3]?.includes('slot_3'));

  await stateA.unmountPocketStation();
  assert.equal(stateA.getMountedManifest(), null);
});

test('Tinpet OS Sprint 3: PocketTinpetKernel 5-layer boot, adapter mount, Tier 0 dispatch, Slot 0 audit & shutdown', async () => {
  const audits: BusAuditRecord[] = [];
  const hwEvents: HardwareTraitEvent[] = [];

  const state = new PocketMedalState({
    storageKey: 'test-kernel-state',
    deviceId: 'devK',
    persistToLocalStorage: false,
  });
  const kernel = new PocketTinpetKernel({
    state,
    onAuditRecord: (rec) => audits.push(rec),
  });

  await kernel.boot('POCKET_PDA');
  assert.equal(kernel.isBooted(), true);
  assert.equal(kernel.getPolicy().maxA2UICardDensity, 'rich');

  // 1. Built-in Tier 0 URI: tinpet://status
  const statusFlow = await kernel.resolveAndDispatch<{ modality: string; deviceCount: number }>('tinpet://status');
  assert.equal(statusFlow.disclosure.matchedTier, 'TIER_0_DETERMINISTIC');
  assert.equal(statusFlow.result?.ok, true);
  assert.equal(statusFlow.result?.data?.modality, 'POCKET_PDA');

  // 2. Switch modality via VFS bus -> CAR_DESK policy applies
  const modeRes = await kernel.dispatch('system.kernel.set_modality', { modality: 'CAR_DESK' }, 'USER_URI');
  assert.equal(modeRes.ok, true);
  assert.equal(kernel.getModality(), 'CAR_DESK');
  assert.equal(kernel.getPolicy().maxA2UICardDensity, 'glanceable');
  assert.equal(kernel.getPolicy().maxDisclosedTools, 4);

  // 3. Mount NmeaGpsAdapter, subscribe to hardware events, feed NMEA fix, resolve via geo.offline:*
  const unsubHw = kernel.onHardwareEvent((ev) => hwEvents.push(ev));
  const gps = new NmeaGpsAdapter();
  await kernel.mountAdapter(gps, {
    transport: 'USB_SERIAL_NMEA',
    portPath: '/dev/ttyACM0',
    baudRate: 9600,
    maxTrustedHdop: 2.0,
    requireXorChecksum: true,
    fixLostTimeoutMs: 5000,
  });

  assert.equal(kernel.listHardwareDevices().length, 1);
  gps.feedLine(signNmea('GPGGA,123519,3502.400,N,08952.800,W,1,09,0.8,95.0,M,0.0,M,,'));
  gps.feedLine(signNmea('GPRMC,123519,A,3502.400,N,08952.800,W,030.0,180.0,111226,000.0,W'));

  assert.equal(hwEvents.some((e) => e.eventName === 'FixAcquired'), true);

  const gpsFlow = await kernel.resolveAndDispatch<GpsLocationTraitAttributes>('geo.offline:current');
  assert.equal(gpsFlow.disclosure.matchedTier, 'TIER_0_DETERMINISTIC');
  assert.equal(gpsFlow.result?.ok, true);
  assert.equal(gpsFlow.result?.data?.hasTrustedFix, true);
  assert.equal(gpsFlow.result?.ui?.glanceable.badge, '9 SATS');

  // 4. Verify Slot 0 bus audit ring recorded the dispatches inside PocketMedalState
  const storedAudits = await state.queryByDomain<BusAuditRecord>(0, 'bus_audit_log', 50);
  assert.ok(storedAudits.length >= 3);
  assert.equal(audits.length, storedAudits.length);

  // 5. Clean shutdown stops adapters and unregisters device capabilities
  unsubHw();
  await kernel.shutdown();
  assert.equal(kernel.isBooted(), false);
  assert.equal(kernel.listHardwareDevices().length, 0);

  const postShutdown = await kernel.dispatch('device.gps_ublox.get_fix', {}, 'USER_URI');
  assert.equal(postShutdown.ok, false);
  assert.equal(postShutdown.error?.code, 'INVALID_ARGS');
});

test('Tinpet OS Sprint 4: tinpet-runtime singleton boot, modality persistence & snapshot notifications', async () => {
  const {
    ALL_OS_MODALITIES,
    ensureTinpetBooted,
    getTinpetRuntimeSnapshot,
    subscribeTinpetRuntime,
    switchTinpetModality,
  } = await import('../src/lib/tinpet-runtime');

  assert.equal(ALL_OS_MODALITIES.length, 4);
  const kernel = await ensureTinpetBooted();
  assert.equal(kernel.isBooted(), true);

  const seen: string[] = [];
  const unsub = subscribeTinpetRuntime((snap) => seen.push(snap.modality));

  const carSnap = await switchTinpetModality('CAR_DESK');
  assert.equal(carSnap.modality, 'CAR_DESK');
  assert.equal(carSnap.policy.maxA2UICardDensity, 'glanceable');
  assert.equal(carSnap.policy.maxDisclosedTools, 4);

  const pdaSnap = await switchTinpetModality('POCKET_PDA');
  assert.equal(pdaSnap.modality, 'POCKET_PDA');
  assert.equal(getTinpetRuntimeSnapshot().modality, 'POCKET_PDA');
  assert.deepEqual(seen, ['CAR_DESK', 'POCKET_PDA']);

  unsub();
});
