import test from 'node:test';
import assert from 'node:assert/strict';
import { PocketMedalState } from '../src/lib/medal-state';
import { PocketTinpetKernel } from '../src/lib/tinpet-kernel';
import { mountPocketRooms } from '../src/lib/tinpet-rooms';
import { AdbShieldAdapter } from '../src/lib/adapters/adb-shield-adapter';
import { PocketStationAdapter } from '../src/lib/adapters/pocket-station-adapter';
import type { BusAuditRecord, HardwareTraitEvent } from '../src/lib/tinpet-os';

test('Tinpet OS Sprint 5: software rooms (notes, tasks, bible, library) & Slot 0 audit logging', async () => {
  const audits: BusAuditRecord[] = [];
  const state = new PocketMedalState({
    storageKey: 'test-sprint5-rooms',
    deviceId: 'devS5',
    persistToLocalStorage: false,
  });
  const kernel = new PocketTinpetKernel({
    state,
    onAuditRecord: (r) => audits.push(r),
  });

  await kernel.boot('POCKET_PDA');
  mountPocketRooms(kernel);

  // Create & list note
  const createdNote = await kernel.dispatch<{ id: string; title: string }>(
    'room.notes.create',
    { title: 'Sprint 5 Note', body: 'Mounted onto VFS bus', tags: ['sprint5'] },
    'USER_URI',
  );
  assert.equal(createdNote.ok, true);
  assert.equal(createdNote.data?.title, 'Sprint 5 Note');

  const listedNotes = await kernel.dispatch<readonly { title: string }[]>(
    'room.notes.list',
    { limit: 5 },
    'USER_URI',
  );
  assert.equal(listedNotes.ok, true);
  assert.equal(listedNotes.data?.[0]?.title, 'Sprint 5 Note');

  // Create & list task
  const createdTask = await kernel.dispatch<{ title: string; priority: string }>(
    'room.tasks.create',
    { title: 'Verify Car Desk HUD', priority: 'high' },
    'USER_URI',
  );
  assert.equal(createdTask.ok, true);
  assert.equal(createdTask.ui?.glanceable.badge, 'HIGH');

  // Bible lookup Tier 0 URI
  const bibleFlow = await kernel.resolveAndDispatch<{ reference: string }>('/?action=bible');
  assert.equal(bibleFlow.disclosure.matchedTier, 'TIER_0_DETERMINISTIC');
  assert.equal(bibleFlow.result?.ok, true);

  // Verify Slot 0 audit log captured dispatches
  const storedAudits = await state.queryByDomain<BusAuditRecord>(0, 'bus_audit_log', 50);
  assert.ok(storedAudits.length >= 4);
  assert.equal(audits.length, storedAudits.length);
});

test('Tinpet OS Sprint 5: AdbShieldAdapter & PocketStationAdapter hardware mounts and confirmation gates', async () => {
  const state = new PocketMedalState({
    storageKey: 'test-sprint5-hw',
    deviceId: 'devHW',
    persistToLocalStorage: false,
  });
  const kernel = new PocketTinpetKernel({ state });
  await kernel.boot('POCKET_PDA');

  const events: HardwareTraitEvent[] = [];
  kernel.onHardwareEvent((ev) => events.push(ev));

  const shellCalls: string[] = [];
  const shield = new AdbShieldAdapter({
    async connect() {
      return true;
    },
    async disconnect() {},
    async shell(_h, _p, command) {
      shellCalls.push(command);
      return { ok: true, stdout: 'Events injected: 1' };
    },
  });

  await kernel.mountAdapter(shield, {
    transport: 'ADB_IP',
    host: '192.168.1.50',
    port: 5555,
  });

  const statusRes = await kernel.dispatch<{ online: boolean }>('device.shield_tv.status', {}, 'USER_URI');
  assert.equal(statusRes.ok, true);
  assert.equal(statusRes.data?.online, true);

  // Unconfirmed physical actuation must be blocked
  const blockedLaunch = await kernel.dispatch('device.shield_tv.launch_pocket_pda', {}, 'WEDNESDAY_LOCAL');
  assert.equal(blockedLaunch.ok, false);
  assert.equal(blockedLaunch.error?.code, 'CONFIRMATION_REQUIRED');

  // Confirmed launch + D-pad succeed
  const okLaunch = await kernel.dispatch('device.shield_tv.launch_pocket_pda', {}, 'USER_URI', {
    confirmedByUser: true,
  });
  assert.equal(okLaunch.ok, true);

  const dpadRes = await kernel.dispatch('device.shield_tv.send_dpad', { key: 'CENTER' }, 'USER_URI', {
    confirmedByUser: true,
  });
  assert.equal(dpadRes.ok, true);
  assert.equal(shellCalls.length, 2);

  // Mount PocketStationAdapter & sync snapshot
  const station = new PocketStationAdapter(state);
  await kernel.mountAdapter(station, {
    transport: 'LOCAL_FS_CARTRIDGE',
    mountPoint: '/mnt/removable/PocketPDA',
  });

  const syncRes = await kernel.dispatch('device.pocket_station.sync_snapshot', { direction: 'PUSH' }, 'USER_URI');
  assert.equal(syncRes.ok, true, JSON.stringify(syncRes.error));
  assert.ok(events.some((e) => e.eventName === 'CartridgeMounted'));
  assert.ok(events.some((e) => e.eventName === 'CartridgeSynced'));

  await kernel.shutdown();
});
