/**
 * ============================================================================
 * MULTI-TARGET DEVICE & OS TESTER (MOBILE / WEB / SHIELD TV / AUDI CAR-DESK)
 * Target: src/components/SettingsTargetTester.tsx
 * ============================================================================
 */

import { useState } from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Globe,
  Play,
  Smartphone,
  Tv,
  Volume2,
  XCircle,
} from 'lucide-react';
import { AdbShieldAdapter, type ShieldDpadKey } from '../lib/adapters/adb-shield-adapter';
import { getOfflineVaultStatus } from '../lib/offline-packs';
import { isRunningInAndroidApp, isRunningOnTv } from '../lib/pda-db';
import type { A2UIPayload } from '../lib/tinpet-os';
import {
  ensureTinpetBooted,
  getTinpetRuntimeSnapshot,
  switchTinpetModality,
} from '../lib/tinpet-runtime';
import { speakUtterance } from '../lib/voice-service';

export type TestTargetId = 'mobile' | 'web' | 'shield' | 'audi';
type ProbeStatus = 'pass' | 'warn' | 'fail';

interface ProbeResult {
  readonly id: string;
  readonly label: string;
  readonly status: ProbeStatus;
  readonly detail: string;
  readonly latencyMs: number;
}

interface SettingsTargetTesterProps {
  readonly panelBg: string;
  readonly subText: string;
  readonly inputCls: string;
  readonly onStatusMessage?: (msg: string) => void;
}

const TARGET_TABS: readonly {
  readonly id: TestTargetId;
  readonly label: string;
  readonly icon: typeof Smartphone;
}[] = [
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
  { id: 'web', label: 'Web Browser', icon: Globe },
  { id: 'shield', label: 'Shield TV', icon: Tv },
  { id: 'audi', label: 'Audi Q5 OS', icon: Car },
];

export function SettingsTargetTester({
  panelBg,
  subText,
  inputCls,
  onStatusMessage,
}: SettingsTargetTesterProps) {
  const [activeTarget, setActiveTarget] = useState<TestTargetId>('mobile');
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<readonly ProbeResult[]>([]);
  const [previewCard, setPreviewCard] = useState<A2UIPayload | null>(null);

  const [shieldHost, setShieldHost] = useState('192.168.1.50');
  const [shieldPort, setShieldPort] = useState('5555');
  const [dpadFocusIndex, setDpadFocusIndex] = useState(0);

  const runProbe = async (
    id: string,
    label: string,
    fn: () => Promise<{ status: ProbeStatus; detail: string; ui?: A2UIPayload }>,
  ): Promise<ProbeResult> => {
    const t0 = performance.now();
    try {
      const out = await fn();
      if (out.ui) setPreviewCard(out.ui);
      return {
        id,
        label,
        status: out.status,
        detail: out.detail,
        latencyMs: Math.round(performance.now() - t0),
      };
    } catch (err) {
      return {
        id,
        label,
        status: 'fail',
        detail: err instanceof Error ? err.message : 'Probe threw an unexpected error.',
        latencyMs: Math.round(performance.now() - t0),
      };
    }
  };

  const handleRunTargetSuite = async (target: TestTargetId) => {
    setRunning(true);
    setResults([]);
    setPreviewCard(null);
    const out: ProbeResult[] = [];

    try {
      const kernel = await ensureTinpetBooted();

      if (target === 'mobile') {
        await switchTinpetModality('POCKET_PDA');
        out.push(
          await runProbe('android-bridge', 'Android Native Bridge', async () => {
            const inApk = isRunningInAndroidApp();
            const hasWidget =
              typeof window !== 'undefined' && Boolean(window.AndroidBridge?.updateHomeWidget);
            return {
              status: inApk ? 'pass' : 'warn',
              detail: inApk
                ? `APK runtime active (HomeWidget=${hasWidget ? 'ready' : 'unavailable'})`
                : 'Running in browser preview (AndroidBridge inactive until opened in APK)',
            };
          }),
        );
        out.push(
          await runProbe('offline-vaults', 'Bundled Offline Vaults', async () => {
            const vault = await getOfflineVaultStatus();
            return {
              status: vault.ready ? 'pass' : 'warn',
              detail: vault.ready
                ? `Vault v${vault.version} ready (${vault.bibleBooks} books, ${vault.lexiconEntries} lexicon entries, ${vault.primerSubjects} primers)`
                : vault.unpacking
                  ? 'Offline knowledge packs unpacking into IndexedDB...'
                  : 'Offline knowledge packs not unpacked yet',
            };
          }),
        );
        out.push(
          await runProbe('room-notes-bus', 'VFS Bus: room.notes.list', async () => {
            const res = await kernel.dispatch('room.notes.list', { limit: 3 }, 'USER_URI');
            return {
              status: res.ok ? 'pass' : 'fail',
              detail: res.ok
                ? `Dispatched cleanly (${res.ui?.glanceable.headline ?? 'OK'})`
                : res.error?.message || 'Dispatch failed',
              ui: res.ui,
            };
          }),
        );
      }

      if (target === 'web') {
        const snap = await switchTinpetModality('POCKET_STATION_DOCK');
        out.push(
          await runProbe('pwa-runtime', 'Browser / PWA Environment', async () => {
            const hasSw = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
            const hasIdb = typeof indexedDB !== 'undefined';
            return {
              status: hasIdb ? 'pass' : 'fail',
              detail: `IndexedDB=${hasIdb ? 'yes' : 'no'} · ServiceWorker=${hasSw ? 'supported' : 'no'} · Tools=${snap.policy.maxDisclosedTools}`,
            };
          }),
        );
        out.push(
          await runProbe('room-library-bus', 'VFS Bus: room.library.list', async () => {
            const res = await kernel.dispatch('room.library.list', {}, 'USER_URI');
            return {
              status: res.ok ? 'pass' : 'fail',
              detail: res.ok
                ? `${res.ui?.glanceable.headline ?? 'Shelf OK'} · ${snap.policy.maxA2UICardDensity} cards`
                : res.error?.message || 'Library dispatch failed',
              ui: res.ui,
            };
          }),
        );
        out.push(
          await runProbe('room-tasks-bus', 'VFS Bus: room.tasks.list', async () => {
            const res = await kernel.dispatch('room.tasks.list', { includeDone: false }, 'USER_URI');
            return {
              status: res.ok ? 'pass' : 'fail',
              detail: res.ok
                ? res.ui?.glanceable.headline ?? 'Tasks OK'
                : res.error?.message || 'Tasks dispatch failed',
            };
          }),
        );
      }

      if (target === 'shield') {
        await switchTinpetModality('POCKET_PDA');
        const parsedPort = Math.max(1, Number(shieldPort) || 5555);
        const adapter = new AdbShieldAdapter();
        out.push(
          await runProbe('tv-detection', '10-Foot Leanback Detection', async () => {
            const tv = isRunningOnTv();
            return {
              status: 'pass',
              detail: tv
                ? 'Running on Android TV / Leanback hardware'
                : 'Simulating 10-foot D-Pad focus grid on handheld/desktop',
            };
          }),
        );
        out.push(
          await runProbe('shield-adb-mount', `Mount AdbShieldAdapter (${shieldHost}:${parsedPort})`, async () => {
            await kernel.mountAdapter(adapter, {
              transport: 'ADB_IP',
              host: shieldHost.trim() || '192.168.1.50',
              port: parsedPort,
            });
            const statusRes = await kernel.dispatch('device.shield_tv.status', {}, 'USER_URI');
            return {
              status: statusRes.ok ? 'pass' : 'warn',
              detail: statusRes.ok
                ? `${statusRes.ui?.glanceable.headline} (${statusRes.ui?.glanceable.subline})`
                : statusRes.error?.message || 'Shield unreachable on current network',
              ui: statusRes.ui,
            };
          }),
        );
        out.push(
          await runProbe('shield-risk-gate', 'ACTUATE_PHYSICAL Risk Gate', async () => {
            const blocked = await kernel.dispatch(
              'device.shield_tv.send_dpad',
              { key: 'CENTER' },
              'WEDNESDAY_LOCAL',
              { confirmedByUser: false },
            );
            const blockedOk = !blocked.ok && blocked.error?.code === 'CONFIRMATION_REQUIRED';
            return {
              status: blockedOk ? 'pass' : 'fail',
              detail: blockedOk
                ? 'Unconfirmed Shield TV remote command safely blocked (CONFIRMATION_REQUIRED)'
                : 'Risk gate did not block unconfirmed physical actuation',
            };
          }),
        );
      }

      if (target === 'audi') {
        const carSnap = await switchTinpetModality('CAR_DESK');
        out.push(
          await runProbe('car-hal-policy', '2013 Audi Q5 Car-Desk HAL', async () => {
            const ok =
              carSnap.policy.maxA2UICardDensity === 'glanceable' &&
              carSnap.policy.maxDisclosedTools === 4;
            return {
              status: ok ? 'pass' : 'fail',
              detail: `Density=${carSnap.policy.maxA2UICardDensity} · Tools=${carSnap.policy.maxDisclosedTools} · Cloud=${carSnap.policy.allowCloudFallback ? 'fallback' : 'offline'}`,
            };
          }),
        );
        out.push(
          await runProbe('car-kernel-hud', 'A2UI Glanceable HUD Probe', async () => {
            const res = await kernel.dispatch('system.kernel.status', {}, 'USER_URI');
            return {
              status: res.ok && Boolean(res.ui) ? 'pass' : 'fail',
              detail: res.ui?.spoken || 'No A2UI payload returned',
              ui: res.ui,
            };
          }),
        );
        out.push(
          await runProbe('car-voice-readback', 'Cabin Voice Readback Check', async () => {
            const spoke = speakUtterance({
              text: 'Audi Q5 Car Desk test ready. Glanceable HUD and push-to-talk safety active.',
              preferMale: true,
              source: 'settings-tester',
            });
            return {
              status: spoke ? 'pass' : 'warn',
              detail: spoke
                ? 'Voice readback triggered cleanly'
                : 'Browser blocked autoplay TTS — tap Speak button below after user gesture',
            };
          }),
        );
      }

      setResults(out);
      const passCount = out.filter((r) => r.status === 'pass').length;
      onStatusMessage?.(
        `Target Tester (${target.toUpperCase()}): ${passCount}/${out.length} checks passed · Slot 0 audits: ${getTinpetRuntimeSnapshot().recentAuditCount}.`,
      );
    } finally {
      setRunning(false);
    }
  };

  const handleSimulatedDpad = async (key: ShieldDpadKey) => {
    if (key === 'LEFT' || key === 'UP') setDpadFocusIndex((i) => (i + 3) % 4);
    if (key === 'RIGHT' || key === 'DOWN') setDpadFocusIndex((i) => (i + 1) % 4);
    const kernel = await ensureTinpetBooted();
    if (kernel.listHardwareDevices().some((d) => d.id === 'shield_tv')) {
      await kernel.dispatch('device.shield_tv.send_dpad', { key }, 'USER_URI', {
        confirmedByUser: true,
      });
    }
  };

  return (
    <div
      data-testid="card-settings-target-tester"
      className={`space-y-3 rounded-2xl border p-3.5 text-xs ${panelBg}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold">Multi-Target App &amp; OS Tester (On-the-Go)</p>
          <p className={`text-[11px] ${subText}`}>
            Run live TinpetBus, vault, voice, and hardware probes for Mobile, Web, Shield TV, and 2013 Audi Q5.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          data-testid="button-run-target-test"
          onClick={() => void handleRunTargetSuite(activeTarget)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 font-semibold text-white shadow-sm disabled:opacity-50"
        >
          <Play size={12} />
          {running ? 'Testing…' : 'Run Target Test'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {TARGET_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTarget === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`button-tester-tab-${tab.id}`}
              onClick={() => {
                setActiveTarget(tab.id);
                setResults([]);
                setPreviewCard(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                active
                  ? 'border-[#45695a] bg-[#45695a] text-white shadow-sm'
                  : 'border-current/15 hover:bg-black/5'
              }`}
            >
              <Icon size={13} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTarget === 'shield' && (
        <div className="space-y-2 rounded-xl border border-current/15 p-2.5">
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={shieldHost}
              onChange={(e) => setShieldHost(e.target.value)}
              placeholder="192.168.1.50"
              aria-label="Shield TV IP Address"
              className={`col-span-2 rounded-lg border px-2.5 py-1.5 text-[11px] outline-none ${inputCls}`}
            />
            <input
              type="number"
              value={shieldPort}
              onChange={(e) => setShieldPort(e.target.value)}
              placeholder="5555"
              aria-label="Shield TV ADB Port"
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] outline-none ${inputCls}`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid grid-cols-4 gap-1">
              {['Today', 'Bible', 'Library', 'Games'].map((tile, idx) => (
                <span
                  key={tile}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                    dpadFocusIndex === idx
                      ? 'border-[#45695a] bg-[#45695a] text-white'
                      : 'border-current/15 opacity-70'
                  }`}
                >
                  {tile}
                </span>
              ))}
            </div>
            <div className="flex gap-1">
              {(['LEFT', 'CENTER', 'RIGHT'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => void handleSimulatedDpad(k)}
                  className="rounded-lg border border-current/20 px-2 py-1 text-[10px] font-bold hover:bg-black/5"
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-1.5">
          {results.map((r) => (
            <div
              key={r.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-current/10 bg-black/[0.03] px-2.5 py-2 dark:bg-white/[0.03]"
            >
              <div className="flex items-start gap-2">
                {r.status === 'pass' ? (
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                ) : r.status === 'warn' ? (
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-500" />
                ) : (
                  <XCircle size={14} className="mt-0.5 shrink-0 text-rose-600" />
                )}
                <div>
                  <p className="text-[11px] font-bold">{r.label}</p>
                  <p className={`text-[10px] ${subText}`}>{r.detail}</p>
                </div>
              </div>
              <span className={`shrink-0 text-[10px] font-semibold ${subText}`}>
                {r.latencyMs}ms
              </span>
            </div>
          ))}
        </div>
      )}

      {previewCard && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#45695a]/35 bg-[#101815] px-3 py-2 text-[#f3f1e7]">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-wider text-[#8fd0b0]">
              A2UI Preview · {previewCard.glanceable.badge || previewCard.cardType}
            </p>
            <p className="truncate text-xs font-bold">{previewCard.glanceable.headline}</p>
            {previewCard.glanceable.subline && (
              <p className="truncate text-[10px] text-[#d6d3c4]">{previewCard.glanceable.subline}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => speakUtterance({ text: previewCard.spoken, preferMale: true })}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#45695a] px-2.5 py-1.5 text-[10px] font-bold text-white"
          >
            <Volume2 size={12} />
            <span>Speak</span>
          </button>
        </div>
      )}
    </div>
  );
}
