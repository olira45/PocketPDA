import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Car,
  CheckCircle2,
  Compass,
  Cpu,
  Gauge,
  Mic,
  Music,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  Square,
  Sun,
  Usb,
  Waves,
} from 'lucide-react';
import { AUDI_Q5_VEHICLE_PROFILE } from '../lib/audi-q5-profile';
import { buildFullSnapshot } from '../lib/cloud-sync';
import type { Book } from '../lib/library-db';
import {
  playReferenceTone,
  REFERENCE_PITCH_PRESETS,
  startAcousticAnalyzer,
  type AcousticReading,
} from '../lib/acoustic-dsp';
import {
  AUDI_EA888_DTC_BOOK,
  auditDirectoryForAudiMmiAndArk,
  connectWebMidi,
  connectWebSerialGps,
  Elm327BluetoothClient,
  identifyChordOrInterval,
  isFileSystemAccessSupported,
  isWebBluetoothSupported,
  isWebMidiSupported,
  isWebSerialSupported,
  midiToNoteName,
  PolyphonicSynth,
  runObdDecoderBenchCheck,
  type DirectoryAuditReport,
  type DirectoryHandleLike,
  type NmeaFix,
  type ObdLiveTelemetry,
} from '../lib/pixelbook-hardware';
import {
  armNfcTagWrite,
  cancelNfcTagWrite,
  getHardwareCapabilities,
  getUsbOtgDevices,
  isAndroidAppRuntime,
  openExhibitionDreamSettings,
  openNfcSettings,
  pickUsbOtgArkFolder,
  subscribeNativeSensors,
  writeUsbOtgArkFile,
  type HardwareCapabilitiesSnapshot,
  type NativeSensorFrame,
  type UsbOtgStatus,
} from '../lib/platform-bridge';

export type SiliconLabTab = 'sensors' | 'acoustic' | 'nfc' | 'usb' | 'midi' | 'obd';

export interface SiliconHardwareLabProps {
  initialTab?: SiliconLabTab;
  onPreviewExhibition?: () => void;
  onTriggerTransform?: (target: string) => void;
  books?: Book[];
  onNotify?: (msg: string) => void;
}

interface NfcPreset {
  target: string;
  label: string;
  desc: string;
  uri: string;
}

const NFC_STICKER_PRESETS: NfcPreset[] = [
  { target: 'car', label: '2013 Audi Q5 Dash', desc: 'Boot Car OS cockpit & GPS map', uri: 'pocketpda://transform/car' },
  { target: 'study', label: 'Study Desk', desc: 'Open Offline Library Desk', uri: 'pocketpda://transform/study' },
  { target: 'bible', label: 'Chapel & KJV Reader', desc: 'Open Holy Bible Desk', uri: 'pocketpda://transform/bible' },
  { target: 'wednesday', label: 'W.E.D.N.E.S.D.A.Y.', desc: 'Summon Study Companion', uri: 'pocketpda://transform/wednesday' },
  { target: 'sensors', label: 'Silicon Sensor Lab', desc: 'Open Barometer, Compass & Level', uri: 'pocketpda://transform/sensors' },
  { target: 'vault', label: 'Titan M2 Vault', desc: 'Open Hardware-Encrypted Vault', uri: 'pocketpda://transform/vault' },
  { target: 'kid', label: 'Kid Study Station', desc: 'Switch to K-5 Elementary Desk', uri: 'pocketpda://transform/kid' },
  { target: 'exhibition', label: 'Touchstone Nightstand', desc: 'Launch OLED Exhibition Mode', uri: 'pocketpda://transform/exhibition' },
];

const PIANO_KEYS: Array<{ midi: number; label: string; sharp: boolean }> = [
  { midi: 48, label: 'C3', sharp: false },
  { midi: 49, label: 'C#3', sharp: true },
  { midi: 50, label: 'D3', sharp: false },
  { midi: 51, label: 'D#3', sharp: true },
  { midi: 52, label: 'E3', sharp: false },
  { midi: 53, label: 'F3', sharp: false },
  { midi: 54, label: 'F#3', sharp: true },
  { midi: 55, label: 'G3', sharp: false },
  { midi: 56, label: 'G#3', sharp: true },
  { midi: 57, label: 'A3', sharp: false },
  { midi: 58, label: 'A#3', sharp: true },
  { midi: 59, label: 'B3', sharp: false },
  { midi: 60, label: 'C4', sharp: false },
  { midi: 61, label: 'C#4', sharp: true },
  { midi: 62, label: 'D4', sharp: false },
  { midi: 63, label: 'D#4', sharp: true },
  { midi: 64, label: 'E4', sharp: false },
  { midi: 65, label: 'F4', sharp: false },
  { midi: 66, label: 'F#4', sharp: true },
  { midi: 67, label: 'G4', sharp: false },
  { midi: 68, label: 'G#4', sharp: true },
  { midi: 69, label: 'A4', sharp: false },
  { midi: 70, label: 'A#4', sharp: true },
  { midi: 71, label: 'B4', sharp: false },
];

function cardinalFromDeg(deg: number | null): string {
  if (deg == null || !Number.isFinite(deg)) return '--';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

async function computeSha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const SiliconHardwareLab: React.FC<SiliconHardwareLabProps> = ({
  initialTab = 'sensors',
  onPreviewExhibition,
  onTriggerTransform,
  books = [],
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<SiliconLabTab>(initialTab);
  const isAndroid = useMemo(() => isAndroidAppRuntime(), []);
  const [caps, setCaps] = useState<HardwareCapabilitiesSnapshot | null>(() => getHardwareCapabilities());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // ---------------------------------------------------------------------------
  // Tab 1: Silicon Sensors State
  // ---------------------------------------------------------------------------
  const [sensorsActive, setSensorsActive] = useState(false);
  const [sensorSource, setSensorSource] = useState<'idle' | 'android' | 'browser'>('idle');
  const [sensorFrame, setSensorFrame] = useState<NativeSensorFrame | null>(null);
  const [floorZeroAltM, setFloorZeroAltM] = useState<number | null>(null);
  const [peakUt, setPeakUt] = useState<number>(0);
  const accelHistRef = useRef<number[]>([]);

  useEffect(() => {
    if (!sensorsActive) {
      setSensorSource('idle');
      return;
    }
    if (isAndroid) {
      setSensorSource('android');
      const unsub = subscribeNativeSensors((frame) => {
        setSensorFrame(frame);
        if (frame.hasMag && typeof frame.magMicroTesla === 'number') {
          setPeakUt((prev) => Math.max(prev, frame.magMicroTesla));
        }
      });
      return () => {
        unsub();
      };
    }

    // Graceful browser DeviceOrientation / DeviceMotion fallback on non-APK runtimes
    setSensorSource('browser');
    let latestPitch = 0;
    let latestRoll = 0;
    let latestAzimuth = 0;
    let hasBrowserOrient = false;

    const emptyFrame = (): NativeSensorFrame => ({
      timestampMs: Date.now(),
      hasPressure: false,
      pressureHpa: 0,
      altitudeMeters: 0,
      trendDeltaHpa: 0,
      stormForecast: 'No Browser Barometer',
      hasAccel: false,
      ax: 0,
      ay: 0,
      az: 0,
      hasGyro: false,
      gx: 0,
      gy: 0,
      gz: 0,
      pitchDeg: 0,
      rollDeg: 0,
      rmsAccelG: 0,
      dominantHz: 0,
      hasMag: false,
      mx: 0,
      my: 0,
      mz: 0,
      magMicroTesla: 0,
      azimuthDeg: 0,
      hasLight: false,
      lux: 0,
      elapsedMs: 0,
    });

    const onOrientation = (ev: DeviceOrientationEvent) => {
      const beta = typeof ev.beta === 'number' ? ev.beta : 0;
      const gamma = typeof ev.gamma === 'number' ? ev.gamma : 0;
      const webkitHeading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      const alpha = typeof webkitHeading === 'number'
        ? webkitHeading
        : typeof ev.alpha === 'number'
          ? (360 - ev.alpha) % 360
          : null;
      latestPitch = Number(beta.toFixed(1));
      latestRoll = Number(gamma.toFixed(1));
      if (alpha !== null) {
        latestAzimuth = Math.round(((alpha % 360) + 360) % 360);
        hasBrowserOrient = true;
      }
      setSensorFrame((prev) => ({
        ...(prev ?? emptyFrame()),
        timestampMs: Date.now(),
        pitchDeg: latestPitch,
        rollDeg: latestRoll,
        hasMag: hasBrowserOrient,
        azimuthDeg: latestAzimuth,
      }));
    };

    const onMotion = (ev: DeviceMotionEvent) => {
      const a = ev.acceleration || ev.accelerationIncludingGravity;
      if (!a) return;
      const ax = a.x ?? 0;
      const ay = a.y ?? 0;
      const az = a.z ?? 0;
      const magG = ev.acceleration
        ? Math.sqrt(ax * ax + ay * ay + az * az) / 9.81
        : Math.abs(Math.sqrt(ax * ax + ay * ay + az * az) / 9.81 - 1);
      const hist = accelHistRef.current;
      hist.push(magG);
      if (hist.length > 32) hist.shift();
      const rms = Math.sqrt(hist.reduce((s, v) => s + v * v, 0) / Math.max(1, hist.length));
      setSensorFrame((prev) => ({
        ...(prev ?? emptyFrame()),
        timestampMs: Date.now(),
        hasAccel: true,
        ax: Number(ax.toFixed(2)),
        ay: Number(ay.toFixed(2)),
        az: Number(az.toFixed(2)),
        pitchDeg: prev?.pitchDeg ?? latestPitch,
        rollDeg: prev?.rollDeg ?? latestRoll,
        rmsAccelG: Number(rms.toFixed(4)),
      }));
    };

    window.addEventListener('deviceorientation', onOrientation);
    window.addEventListener('devicemotion', onMotion);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('devicemotion', onMotion);
    };
  }, [sensorsActive, isAndroid]);

  // ---------------------------------------------------------------------------
  // Tab 2: Chromatic Pitch Tuner + Relative Sound Level (Uncalibrated dB)
  // ---------------------------------------------------------------------------
  const [acousticActive, setAcousticActive] = useState(false);
  const [acousticError, setAcousticError] = useState('');
  const [acousticReading, setAcousticReading] = useState<AcousticReading | null>(null);
  const [referenceA4, setReferenceA4] = useState<number>(440);
  const acousticHandleRef = useRef<{ stop: () => void; setReferenceA4: (hz: number) => void; resetPeak: () => void } | null>(null);

  const toggleAcoustic = async () => {
    if (acousticActive) {
      acousticHandleRef.current?.stop();
      acousticHandleRef.current = null;
      setAcousticActive(false);
      return;
    }
    setAcousticError('');
    try {
      const handle = await startAcousticAnalyzer(
        (reading) => setAcousticReading(reading),
        { referenceA4 },
      );
      acousticHandleRef.current = handle;
      setAcousticActive(true);
    } catch (err) {
      setAcousticError(err instanceof Error ? err.message : 'Microphone permission or audio input unavailable.');
    }
  };

  useEffect(() => {
    acousticHandleRef.current?.setReferenceA4(referenceA4);
  }, [referenceA4]);

  useEffect(() => {
    return () => {
      acousticHandleRef.current?.stop();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Tab 3: NFC & Touchstone
  // ---------------------------------------------------------------------------
  const [nfcArmingUri, setNfcArmingUri] = useState<string | null>(null);
  const [nfcStatusMsg, setNfcStatusMsg] = useState<string>('');

  const handleWriteNfc = async (preset: NfcPreset) => {
    setNfcArmingUri(preset.uri);
    setNfcStatusMsg(`Hold Pixel 6 back against NTAG215 sticker to write ${preset.uri}...`);
    const res = await armNfcTagWrite(preset.uri);
    setNfcArmingUri(null);
    if (res.ok) {
      const msg = `Written "${preset.label}" (${res.uri ?? preset.uri}) via ${res.tech ?? 'NDEF'}.`;
      setNfcStatusMsg(msg);
      onNotify?.(msg);
    } else {
      setNfcStatusMsg(res.error || 'NFC write cancelled or unsupported.');
    }
  };

  const handleCancelNfcWrite = () => {
    cancelNfcTagWrite();
    setNfcArmingUri(null);
    setNfcStatusMsg('NFC tag write disarmed.');
  };

  // ---------------------------------------------------------------------------
  // Tab 4: USB-C OTG & Audi MMI 3G+ Ark Forge
  // ---------------------------------------------------------------------------
  const [usbOtgStatus, setUsbOtgStatus] = useState<UsbOtgStatus | null>(() => getUsbOtgDevices());
  const [usbOtgMsg, setUsbOtgMsg] = useState('');
  const [usbBusy, setUsbBusy] = useState(false);
  const [mmiAudit, setMmiAudit] = useState<DirectoryAuditReport | null>(null);
  const [mmiAuditError, setMmiAuditError] = useState('');

  const handleScanUsbOtg = () => {
    const res = getUsbOtgDevices();
    setUsbOtgStatus(res);
    setCaps(getHardwareCapabilities());
    setUsbOtgMsg(res ? `Scanned USB bus: ${res.count} device(s) detected.` : 'Android USB host APIs unavailable in browser mode.');
  };

  const handleLinkUsbFolder = async () => {
    setUsbBusy(true);
    const res = await pickUsbOtgArkFolder();
    setUsbBusy(false);
    if (res.ok) {
      setUsbOtgStatus(getUsbOtgDevices());
      setUsbOtgMsg(`Linked USB-C OTG folder (${res.fileCount ?? 0} top-level files).`);
      onNotify?.('USB-C OTG Ark folder linked.');
    } else {
      setUsbOtgMsg(res.error || 'Could not link USB-C OTG folder.');
    }
  };

  const handleWriteOtgArk = async () => {
    setUsbBusy(true);
    try {
      const snapshot = await buildFullSnapshot(books);
      const payloadJson = JSON.stringify(snapshot, null, 2);
      const sha256 = await computeSha256Hex(payloadJson);
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `pocket-pda-ark-${stamp}.ark.json`;
      const envelope = JSON.stringify({ format: 'POCKET_PDA_ARK_V1', exportedAt: snapshot.exportedAt, sha256, snapshot }, null, 2);
      const res1 = await writeUsbOtgArkFile(filename, 'application/json', envelope);
      if (!res1.ok) {
        setUsbOtgMsg(res1.error || 'Failed to write Ark file to USB-C OTG.');
        return;
      }
      await writeUsbOtgArkFile(`${filename}.sha256`, 'text/plain', `${sha256}  ${filename}\n`);
      const msg = `Wrote ${filename} + .sha256 (${res1.bytesWritten ?? envelope.length} bytes) to USB-C OTG.`;
      setUsbOtgMsg(msg);
      onNotify?.(msg);
    } catch (err) {
      setUsbOtgMsg(err instanceof Error ? err.message : 'Ark OTG export failed.');
    } finally {
      setUsbBusy(false);
    }
  };

  const handleAuditMmiDirectory = async () => {
    setMmiAuditError('');
    try {
      const picker = (window as Window & { showDirectoryPicker?: (o?: { mode?: string }) => Promise<DirectoryHandleLike> }).showDirectoryPicker;
      if (!picker) {
        setMmiAuditError('File System Access directory picker is not supported on this runtime.');
        return;
      }
      const handle = await picker({ mode: 'read' });
      const report = await auditDirectoryForAudiMmiAndArk(handle);
      setMmiAudit(report);
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setMmiAuditError(err instanceof Error ? err.message : 'Folder audit cancelled or failed.');
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Tab 5: WebMIDI USB Piano Conservatory
  // ---------------------------------------------------------------------------
  const synthRef = useRef<PolyphonicSynth | null>(null);
  const midiConnRef = useRef<{ disconnect: () => void } | null>(null);
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiPorts, setMidiPorts] = useState<string[]>([]);
  const [midiError, setMidiError] = useState('');
  const [activeNotes, setActiveNotes] = useState<number[]>([]);
  const [sustainOn, setSustainOn] = useState(false);

  const ensureSynth = (): PolyphonicSynth => {
    if (!synthRef.current) synthRef.current = new PolyphonicSynth();
    return synthRef.current;
  };

  const handleToggleMidi = async () => {
    if (midiConnected) {
      midiConnRef.current?.disconnect();
      midiConnRef.current = null;
      setMidiConnected(false);
      setMidiPorts([]);
      return;
    }
    setMidiError('');
    try {
      const synth = ensureSynth();
      const conn = await connectWebMidi({
        onNoteOn: (note, velocity) => {
          synth.noteOn(note, velocity);
          setActiveNotes((prev) => (prev.includes(note) ? prev : [...prev, note].sort((a, b) => a - b)));
        },
        onNoteOff: (note) => {
          synth.noteOff(note);
          setActiveNotes((prev) => prev.filter((n) => n !== note));
        },
        onSustainChange: (down) => {
          synth.setSustain(down);
          setSustainOn(down);
        },
        onPortsChanged: (ports) => {
          setMidiPorts(ports.filter((p) => p.direction === 'input').map((p) => `${p.name} (${p.manufacturer})`));
        },
      });
      midiConnRef.current = conn;
      setMidiConnected(true);
    } catch (err) {
      setMidiError(err instanceof Error ? err.message : 'WebMIDI unavailable or permission denied.');
    }
  };

  const handlePianoDown = (midi: number) => {
    const synth = ensureSynth();
    synth.noteOn(midi, 104);
    setActiveNotes((prev) => (prev.includes(midi) ? prev : [...prev, midi].sort((a, b) => a - b)));
  };

  const handlePianoUp = (midi: number) => {
    synthRef.current?.noteOff(midi);
    setActiveNotes((prev) => prev.filter((n) => n !== midi));
  };

  const handleMidiPanic = () => {
    synthRef.current?.panicAllOff();
    setActiveNotes([]);
    setSustainOn(false);
  };

  useEffect(() => {
    return () => {
      midiConnRef.current?.disconnect();
      synthRef.current?.dispose();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Tab 6: Audi Q5 OBD-II & WebSerial GPS
  // ---------------------------------------------------------------------------
  const obdClientRef = useRef<Elm327BluetoothClient | null>(null);
  const serialGpsRef = useRef<{ disconnect: () => void } | null>(null);
  const [obdTelemetry, setObdTelemetry] = useState<ObdLiveTelemetry | null>(null);
  const [obdBenchMsg, setObdBenchMsg] = useState('');
  const [obdError, setObdError] = useState('');
  const [serialFix, setSerialFix] = useState<NmeaFix | null>(null);
  const [serialStatus, setSerialStatus] = useState('');
  const [serialActive, setSerialActive] = useState(false);

  const handleToggleObd = async () => {
    if (obdTelemetry?.connected && obdClientRef.current) {
      obdClientRef.current.disconnect();
      setObdTelemetry((prev) => (prev ? { ...prev, connected: false } : null));
      return;
    }
    setObdError('');
    try {
      if (!obdClientRef.current) {
        obdClientRef.current = new Elm327BluetoothClient();
      }
      await obdClientRef.current.connect((t) => setObdTelemetry(t));
    } catch (err) {
      setObdError(err instanceof Error ? err.message : 'BLE OBD-II connection cancelled or failed.');
    }
  };

  const handleScanDtcs = async () => {
    if (!obdClientRef.current) return;
    try {
      await obdClientRef.current.scanDtcs((t) => setObdTelemetry(t));
    } catch (err) {
      setObdError(err instanceof Error ? err.message : 'Failed to scan Mode 03 DTCs.');
    }
  };

  const handleRunObdBench = () => {
    const res = runObdDecoderBenchCheck();
    setObdBenchMsg(res.summary);
  };

  const handleToggleSerialGps = async () => {
    if (serialActive && serialGpsRef.current) {
      serialGpsRef.current.disconnect();
      serialGpsRef.current = null;
      setSerialActive(false);
      return;
    }
    try {
      const handle = await connectWebSerialGps(
        (fix) => setSerialFix(fix),
        (msg) => setSerialStatus(msg),
        9600,
      );
      serialGpsRef.current = handle;
      setSerialActive(true);
    } catch (err) {
      setSerialStatus(err instanceof Error ? err.message : 'WebSerial GPS cancelled or unsupported.');
    }
  };

  useEffect(() => {
    return () => {
      obdClientRef.current?.disconnect();
      serialGpsRef.current?.disconnect();
    };
  }, []);

  const currentAltM = sensorFrame?.hasPressure ? sensorFrame.altitudeMeters : null;
  const floorDeltaFt =
    currentAltM != null && floorZeroAltM != null
      ? (currentAltM - floorZeroAltM) * 3.28084
      : null;
  const approxFloors = floorDeltaFt != null ? Math.round(floorDeltaFt / 10.5) : null;
  const pitch = sensorFrame?.pitchDeg ?? 0;
  const roll = sensorFrame?.rollDeg ?? 0;
  const isLevel = Math.abs(pitch) <= 1.0 && Math.abs(roll) <= 1.0 && sensorsActive;
  const vibG = sensorFrame?.rmsAccelG ?? 0;
  const vibLabel = !sensorsActive
    ? 'Idle Standby (~50 Hz IMU)'
    : vibG < 0.04
      ? 'Low Shake (<0.04g RMS · Coarse ~50 Hz IMU)'
      : vibG <= 0.1
        ? 'Moderate Idle Shake (0.04–0.10g RMS · ~50 Hz IMU)'
        : 'Elevated Shake (>0.10g RMS — Coarse IMU Check Only)';
  const magUt = sensorFrame?.hasMag ? sensorFrame.magMicroTesla : 0;
  const magSpike = magUt > 85;

  const tabs: Array<{ id: SiliconLabTab; label: string; Icon: React.ElementType }> = [
    { id: 'sensors', label: 'Sensors', Icon: Gauge },
    { id: 'acoustic', label: 'Pitch Tuner & Sound Level', Icon: Mic },
    { id: 'nfc', label: 'NFC & Touchstone', Icon: Radio },
    { id: 'usb', label: 'USB-C & Ark Forge', Icon: Usb },
    { id: 'midi', label: 'MIDI Piano', Icon: Music },
    { id: 'obd', label: 'Audi OBD-II & GPS', Icon: Car },
  ];

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#2f4d44] bg-[#0b181d] p-4 text-slate-100 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <Cpu size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight">Silicon Hardware Lab · Mark VII.1</h2>
              <p className="text-[11px] text-slate-300">
                100% offline instrument bench ·{' '}
                {isAndroid ? 'Pixel 6 AndroidBridge Active' : 'Desktop / Browser Web Hardware Mode'}
              </p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
            Zero-AI Deterministic Silicon
          </span>
        </div>

        {/* Tab Strip */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tabs.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: SENSORS */}
      {activeTab === 'sensors' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5">
            <div className="text-xs">
              <p className="font-bold">
                Stream Mode:{' '}
                <span className="text-emerald-600 dark:text-emerald-400">
                  {sensorSource === 'android'
                    ? 'Pixel 6 AndroidBridge Silicon Stream'
                    : sensorSource === 'browser'
                      ? 'Browser DeviceMotion/Orientation Fallback'
                      : 'Stopped'}
                </span>
              </p>
              {caps?.sensors && (
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Barometer: {caps.sensors.barometer ? 'Yes' : 'No'} · Accel/Gyro: {caps.sensors.accelerometer && caps.sensors.gyroscope ? 'Yes' : 'Partial'} · Mag: {caps.sensors.magnetometer ? 'Yes' : 'No'} · Light: {caps.sensors.light ? 'Yes' : 'No'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSensorsActive((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm ${
                sensorsActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {sensorsActive ? <Square size={14} /> : <Play size={14} />}
              <span>{sensorsActive ? 'Stop Sensors' : 'Start Silicon Sensors'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Card A: Barometric Storm Predictor & Floor Altimeter */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  <Activity size={14} /> Barometric Storm &amp; Altimeter
                </h3>
                <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                  {sensorFrame?.stormForecast || 'Standby'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-2.5">
                  <p className="text-[10px] text-slate-500">Pressure (hPa)</p>
                  <p className="text-lg font-extrabold">
                    {sensorFrame?.hasPressure ? sensorFrame.pressureHpa.toFixed(1) : '--'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Trend: {sensorFrame?.hasPressure ? `${sensorFrame.trendDeltaHpa >= 0 ? '+' : ''}${sensorFrame.trendDeltaHpa.toFixed(2)} hPa` : '--'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-2.5">
                  <p className="text-[10px] text-slate-500">ISA Altitude</p>
                  <p className="text-lg font-extrabold">
                    {currentAltM != null ? `${currentAltM.toFixed(1)} m` : '--'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {currentAltM != null ? `${(currentAltM * 3.28084).toFixed(0)} ft` : 'Barometer needed'}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={currentAltM == null}
                  onClick={() => currentAltM != null && setFloorZeroAltM(currentAltM)}
                  className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:text-sky-300 disabled:opacity-40"
                >
                  Zero Floor Reference
                </button>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {floorDeltaFt != null
                    ? `${floorDeltaFt >= 0 ? '+' : ''}${floorDeltaFt.toFixed(1)} ft · ~${approxFloors} floor${Math.abs(approxFloors ?? 0) === 1 ? '' : 's'}`
                    : 'Tap Zero at ground floor'}
                </span>
              </div>
            </div>

            {/* Card B: Tilt Level & Coarse Idle Shake Check (~50 Hz IMU) */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <Gauge size={14} /> Tilt Level &amp; Coarse Idle Shake Check
                </h3>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${isLevel ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                  {isLevel ? 'LEVEL ±1.0°' : `P ${pitch.toFixed(1)}° · R ${roll.toFixed(1)}°`}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-950">
                  <circle cx="50" cy="50" r="38" fill="none" stroke="#334155" strokeWidth="1" />
                  <circle cx="50" cy="50" r="14" fill="none" stroke={isLevel ? '#10b981' : '#475569'} strokeWidth="1.2" />
                  <line x1="10" y1="50" x2="90" y2="50" stroke="#1e293b" strokeWidth="1" />
                  <line x1="50" y1="10" x2="50" y2="90" stroke="#1e293b" strokeWidth="1" />
                  <circle
                    cx={Math.max(18, Math.min(82, 50 + roll * 1.1))}
                    cy={Math.max(18, Math.min(82, 50 + pitch * 1.1))}
                    r="8"
                    fill={isLevel ? '#10b981' : '#38bdf8'}
                  />
                </svg>
                <div className="flex-1 space-y-1.5 text-xs">
                  <p className="font-bold">Tilt Level &amp; Coarse Idle Shake Check (~50 Hz IMU)</p>
                  <p className="text-sm font-extrabold">
                    {vibG.toFixed(3)} g · {(sensorFrame?.dominantHz ?? 0).toFixed(1)} Hz
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{vibLabel}</p>
                </div>
              </div>
            </div>

            {/* Card C: 3-Axis Magnetometer Compass & EMF/Metal Finder */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <Compass size={14} /> Compass &amp; EMF / Metal Finder
                </h3>
                <button
                  type="button"
                  onClick={() => setPeakUt(0)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  <RotateCcw size={12} /> Reset Peak
                </button>
              </div>
              <div className="flex items-center gap-4">
                <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-950">
                  <text x="50" y="15" textAnchor="middle" fill="#94a3b8" fontSize="9" fontWeight="bold">N</text>
                  <text x="88" y="53" textAnchor="middle" fill="#64748b" fontSize="8">E</text>
                  <text x="50" y="92" textAnchor="middle" fill="#64748b" fontSize="8">S</text>
                  <text x="12" y="53" textAnchor="middle" fill="#64748b" fontSize="8">W</text>
                  <g transform={`rotate(${sensorFrame?.azimuthDeg ?? 0} 50 50)`}>
                    <polygon points="50,18 55,50 50,45 45,50" fill="#ef4444" />
                    <polygon points="50,82 55,50 50,55 45,50" fill="#cbd5e1" />
                  </g>
                </svg>
                <div className="flex-1 space-y-1.5 text-xs">
                  <p className="text-base font-extrabold">
                    {sensorFrame?.hasMag ? `${sensorFrame.azimuthDeg}° ${cardinalFromDeg(sensorFrame.azimuthDeg)}` : '--°'}
                  </p>
                  <p className="text-[11px]">
                    Field: <span className="font-bold">{magUt.toFixed(1)} µT</span> · Peak: <span className="font-bold">{peakUt.toFixed(1)} µT</span>
                  </p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={`h-full transition-all ${magSpike ? 'bg-rose-500' : 'bg-amber-500'}`}
                      style={{ width: `${Math.min(100, (magUt / 150) * 100)}%` }}
                    />
                  </div>
                  {magSpike && (
                    <p className="text-[11px] font-bold text-rose-500">Metal / Stud / Wire Spike (&gt;85 µT)</p>
                  )}
                </div>
              </div>
            </div>

            {/* Card D: Lux Light Meter */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-yellow-600 dark:text-yellow-400">
                <Sun size={14} /> Ambient Light Meter (Lux)
              </h3>
              <p className="text-2xl font-extrabold">
                {sensorFrame?.hasLight ? `${sensorFrame.lux.toFixed(0)} lx` : '-- lx'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {!sensorFrame?.hasLight
                  ? 'Start Android Silicon Sensors on Pixel 6 for live hardware lux readings.'
                  : sensorFrame.lux < 40
                    ? 'Dim / Nightstand — Ideal for Exhibition Night Mode'
                    : sensorFrame.lux < 350
                      ? 'Warm Room — Comfortable evening reading illumination'
                      : sensorFrame.lux < 1200
                        ? 'Bright Study Desk — Optimal textbook contrast'
                        : 'Daylight / Outdoors — High-glare sunlight level'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CHROMATIC PITCH TUNER + RELATIVE SOUND LEVEL (UNCALIBRATED dB) */}
      {activeTab === 'acoustic' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5">
            <div className="space-y-1">
              <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                Chromatic Pitch Tuner + Relative Sound Level (Uncalibrated dB)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleAcoustic()}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white ${
                    acousticActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {acousticActive ? <Square size={14} /> : <Mic size={14} />}
                  <span>{acousticActive ? 'Stop Mic Analyzer' : 'Start Pitch Tuner & Sound Meter'}</span>
                </button>
                {acousticActive && (
                  <button
                    type="button"
                    onClick={() => acousticHandleRef.current?.resetPeak()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold"
                  >
                    <RotateCcw size={13} /> Reset Peak
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-slate-500">Reference A4:</span>
              {[440, 432].map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => setReferenceA4(hz)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    referenceA4 === hz
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {hz} Hz
                </button>
              ))}
            </div>
          </div>

          {acousticError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
              {acousticError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Relative Sound Level (Uncalibrated dB) */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  <Waves size={14} /> Relative Sound Level (Uncalibrated dB)
                </h3>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold">
                  {acousticReading?.noiseZone ?? 'Microphone Idle'}
                </span>
              </div>
              <div className="flex items-baseline gap-4">
                <p className="text-3xl font-black">{acousticReading ? `${acousticReading.dbSpl.toFixed(1)} dB (rel)` : '-- dB'}</p>
                <p className="text-xs text-slate-500">
                  Avg: {acousticReading ? `${acousticReading.dbAvg.toFixed(1)}` : '--'} · Peak: {acousticReading ? `${acousticReading.dbPeak.toFixed(1)}` : '--'} dB (uncalibrated)
                </p>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    (acousticReading?.dbSpl ?? 0) >= 85
                      ? 'bg-rose-500'
                      : (acousticReading?.dbSpl ?? 0) >= 68
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, (((acousticReading?.dbSpl ?? 20) - 20) / 100) * 100))}%` }}
                />
              </div>
            </div>

            {/* ±5 Cents Chromatic & SATB Tuner */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <Music size={14} /> ±5 Cents SATB / Piano Tuner
                </h3>
                {acousticReading?.satbRange && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                    {acousticReading.satbRange}
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between">
                <p className="text-3xl font-black">
                  {acousticReading?.hasPitch && acousticReading.noteName
                    ? `${acousticReading.noteName}${acousticReading.octave ?? ''}`
                    : '--'}
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  {acousticReading?.frequencyHz ? `${acousticReading.frequencyHz.toFixed(2)} Hz` : 'Sing or play a steady tone'}
                </p>
              </div>
              {/* Cents gauge -50..0..+50 */}
              <div className="space-y-1">
                <div className="relative h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="absolute left-1/2 top-0 h-full w-1 -translate-x-1/2 bg-emerald-500/50" />
                  {acousticReading?.hasPitch && (
                    <div
                      className={`absolute top-0.5 h-2 w-3 -translate-x-1/2 rounded-full ${
                        acousticReading.inTune ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ left: `${Math.max(4, Math.min(96, 50 + acousticReading.cents))}%` }}
                    />
                  )}
                </div>
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>-50¢ Flat</span>
                  <span className={acousticReading?.inTune ? 'font-bold text-emerald-500' : ''}>
                    {acousticReading?.hasPitch
                      ? `${acousticReading.cents >= 0 ? '+' : ''}${acousticReading.cents}¢ ${acousticReading.inTune ? '(IN TUNE)' : ''}`
                      : '0¢'}
                  </span>
                  <span>+50¢ Sharp</span>
                </div>
              </div>
            </div>
          </div>

          {/* Reference Pitch Tone Pads */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Offline Reference Pitch Generator (Piano &amp; SATB)
            </h3>
            <div className="flex flex-wrap gap-2">
              {REFERENCE_PITCH_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => playReferenceTone(preset.hz, 1200)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold hover:border-emerald-500"
                >
                  {preset.label} · {preset.hz.toFixed(1)} Hz
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NFC & TOUCHSTONE */}
      {activeTab === 'nfc' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 text-xs">
            <div>
              <p className="font-bold">
                NFC Hardware:{' '}
                <span className={caps?.nfc?.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                  {caps?.nfc?.available
                    ? caps.nfc.enabled
                      ? 'Available & Enabled'
                      : 'Available (Disabled in Android Settings)'
                    : 'Not Detected on This Runtime'}
                </span>
              </p>
              <p className="text-[11px] text-slate-500">
                Program NTAG215 stickers so tapping your Pixel 6 transforms Pocket PDA directly into Car, Study, Vault, or Exhibition mode.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNfcSettings()}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold"
            >
              Open NFC Settings
            </button>
          </div>

          {nfcArmingUri && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500 bg-emerald-500/15 p-3.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
              <span>Hold Pixel 6 against NTAG215 sticker to write {nfcArmingUri}...</span>
              <button
                type="button"
                onClick={handleCancelNfcWrite}
                className="rounded-lg bg-slate-900 px-3 py-1 text-white"
              >
                Cancel
              </button>
            </div>
          )}

          {nfcStatusMsg && !nfcArmingUri && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-xs">
              {nfcStatusMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {NFC_STICKER_PRESETS.map((preset) => (
              <div
                key={preset.target}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <p className="text-xs font-extrabold">{preset.label}</p>
                  <p className="text-[11px] text-slate-500">{preset.desc}</p>
                  <p className="mt-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">{preset.uri}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleWriteNfc(preset)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                  >
                    Write to NFC Sticker
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerTransform?.(preset.target)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-[11px] font-bold"
                  >
                    Test Route Now
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Palm Touchstone Exhibition Mode */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Palm Touchstone Nightstand Exhibition Mode
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              OLED burn-in-safe clock, Christian Liturgy of the Hours, top tasks, and live Pixel barometer while charging.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onPreviewExhibition?.()}
                className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                Preview Exhibition Mode
              </button>
              <button
                type="button"
                onClick={() => openExhibitionDreamSettings()}
                className="rounded-xl border border-amber-600/40 px-3.5 py-2 text-xs font-bold text-amber-800 dark:text-amber-200"
              >
                Set as Pixel 6 Charging Screen Saver
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: USB-C OTG & ARK FORGE */}
      {activeTab === 'usb' && (
        <div className="space-y-3">
          {/* Pixel 6 USB-C OTG Section */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Pixel 6 USB-C OTG Cold-Storage Ark
                </h3>
                <p className="text-[11px] text-slate-500">
                  Connected USB devices: {usbOtgStatus?.count ?? 0} · Saved Tree: {usbOtgStatus?.savedTreeUri ? 'Linked' : 'Not linked yet'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleScanUsbOtg}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold"
              >
                Scan USB-C OTG Devices
              </button>
            </div>

            {usbOtgStatus && usbOtgStatus.devices.length > 0 && (
              <div className="space-y-1 rounded-xl bg-slate-50 dark:bg-slate-900 p-2.5 text-[11px]">
                {usbOtgStatus.devices.map((d, i) => (
                  <p key={i} className="font-mono">
                    {d.productName || d.manufacturerName || 'USB Device'} · VID 0x{d.vendorId.toString(16)} / PID 0x{d.productId.toString(16)}
                  </p>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={usbBusy}
                onClick={() => void handleLinkUsbFolder()}
                className="rounded-xl bg-slate-900 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                Link USB-C Ark Folder
              </button>
              <button
                type="button"
                disabled={usbBusy}
                onClick={() => void handleWriteOtgArk()}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Write Fresh Ark Backup to OTG Drive
              </button>
            </div>
            {usbOtgMsg && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{usbOtgMsg}</p>}
          </div>

          {/* Pixelbook Go / Desktop Audi MMI 3G+ Directory Auditor */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Audi J794 MMI 3G+ &amp; Ark Folder Auditor
                </h3>
                <p className="text-[11px] text-slate-500">
                  Verifies FAT32 SDXC 10,000-file / 8-level folder depth compliance and .ark.json + .sha256 seals.
                </p>
              </div>
              <button
                type="button"
                disabled={!isFileSystemAccessSupported()}
                onClick={() => void handleAuditMmiDirectory()}
                className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-40"
              >
                Audit SD Card / USB-C Ark Folder
              </button>
            </div>

            {mmiAuditError && <p className="text-xs text-rose-500">{mmiAuditError}</p>}

            {mmiAudit && (
              <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold">Folder: {mmiAudit.rootName}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      mmiAudit.audiMmiCompliant
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : 'bg-amber-500/20 text-amber-500'
                    }`}
                  >
                    {mmiAudit.audiMmiCompliant ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                    {mmiAudit.audiMmiCompliant ? 'MMI 3G+ PASS' : 'MMI 3G+ WARN'}
                  </span>
                </div>
                <p className="text-[11px]">
                  Files: <strong>{mmiAudit.totalFiles}</strong> / 10,000 · Max Depth: <strong>{mmiAudit.maxDepth}</strong> / 8 · Size: {(mmiAudit.totalBytes / (1024 * 1024)).toFixed(2)} MB · Ark files: {mmiAudit.arkFiles.length} ({mmiAudit.hasSha256Companion ? '.sha256 verified' : 'no .sha256 found'})
                </p>
                {mmiAudit.arkFiles.length > 0 && (
                  <p className="font-mono text-[10px] text-slate-500">Ark: {mmiAudit.arkFiles.join(', ')}</p>
                )}
                {mmiAudit.warnings.map((w, idx) => (
                  <p key={idx} className="text-[11px] text-amber-500">
                    • {w}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: MIDI PIANO */}
      {activeTab === 'midi' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!isWebMidiSupported()}
                onClick={() => void handleToggleMidi()}
                className={`rounded-xl px-4 py-2 font-bold text-white disabled:opacity-40 ${
                  midiConnected ? 'bg-rose-600' : 'bg-emerald-600'
                }`}
              >
                {midiConnected ? 'Disconnect USB MIDI' : 'Connect USB MIDI Keyboard'}
              </button>
              <button
                type="button"
                onClick={handleMidiPanic}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 font-bold"
              >
                Panic All Off
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${sustainOn ? 'bg-emerald-500/20 text-emerald-500' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                Sustain: {sustainOn ? 'ON' : 'OFF'}
              </span>
              <span className="text-[11px] text-slate-500">
                {midiPorts.length > 0 ? midiPorts.join(', ') : isWebMidiSupported() ? '0ms Built-In Piano Active' : 'WebMIDI N/A — Touch Keys Active'}
              </span>
            </div>
          </div>

          {midiError && <p className="text-xs text-rose-500">{midiError}</p>}

          {/* Chord & Active Note Display */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Detected Chord / Interval</p>
              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                {activeNotes.length > 0 ? identifyChordOrInterval(activeNotes) : 'Play notes on USB MIDI or touch keys below'}
              </p>
            </div>
            <p className="font-mono text-xs text-slate-500">
              {activeNotes.length > 0 ? activeNotes.map(midiToNoteName).join(' · ') : '--'}
            </p>
          </div>

          {/* Interactive 2-Octave Piano Keyboard C3-B4 */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-3">
            <div className="flex min-w-[540px] gap-1">
              {PIANO_KEYS.map((k) => {
                const pressed = activeNotes.includes(k.midi);
                return (
                  <button
                    key={k.midi}
                    type="button"
                    onPointerDown={() => handlePianoDown(k.midi)}
                    onPointerUp={() => handlePianoUp(k.midi)}
                    onPointerLeave={() => handlePianoUp(k.midi)}
                    className={`select-none rounded-b-lg font-bold transition ${
                      k.sharp
                        ? `${pressed ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200'} h-20 w-7 -mx-2 z-10 border border-slate-700 text-[9px] flex items-end justify-center pb-1.5`
                        : `${pressed ? 'bg-emerald-300 text-slate-950' : 'bg-white text-slate-900'} h-32 flex-1 border border-slate-300 text-[10px] flex items-end justify-center pb-2`
                    }`}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: AUDI Q5 OBD-II & SERIAL GPS */}
      {activeTab === 'obd' && (
        <div className="space-y-3">
          {/* Audi Q5 Profile & Security Reminder */}
          <div className="rounded-2xl border border-amber-500/35 bg-[#101916] p-4 text-slate-100 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-amber-400" />
                <span className="text-xs font-extrabold">
                  {AUDI_Q5_VEHICLE_PROFILE.year} {AUDI_Q5_VEHICLE_PROFILE.make} {AUDI_Q5_VEHICLE_PROFILE.model} {AUDI_Q5_VEHICLE_PROFILE.trim}
                </span>
              </div>
              <span className="font-mono text-[11px] text-amber-300">VIN: {AUDI_Q5_VEHICLE_PROFILE.vin}</span>
            </div>
            <p className="text-[11px] text-amber-200/90">
              DEF-OBD-GATEWAY: Unplug BLE OBD-II dongle when finished so the B8.5 CAN gateway enters full sleep and preserves battery.
            </p>
            <p className="text-[11px] text-slate-300">
              Requires a BLE (Bluetooth 4.0+) OBD-II adapter — classic Bluetooth 2.0 SPP dongles are not supported by browser WebBluetooth.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={!isWebBluetoothSupported()}
                onClick={() => void handleToggleObd()}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-40 ${
                  obdTelemetry?.connected ? 'bg-rose-600' : 'bg-emerald-600'
                }`}
              >
                {obdTelemetry?.connected ? `Disconnect (${obdTelemetry.deviceName || 'ELM327'})` : 'Connect BLE ELM327'}
              </button>
              <button
                type="button"
                disabled={!obdTelemetry?.connected}
                onClick={() => void handleScanDtcs()}
                className="rounded-xl border border-amber-400/50 px-3 py-2 text-xs font-bold text-amber-200 disabled:opacity-40"
              >
                Scan Mode 03 Fault Codes
              </button>
              <button
                type="button"
                onClick={handleRunObdBench}
                className="rounded-xl border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200"
              >
                Run Offline Decoder Bench Self-Check (Parser Test Only)
              </button>
            </div>
            {obdError && <p className="text-xs text-rose-400">{obdError}</p>}
            {obdBenchMsg && <p className="text-xs text-emerald-300">{obdBenchMsg}</p>}
          </div>

          {/* Live OBD Gauges */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              { label: 'Engine RPM', val: obdTelemetry?.rpm != null ? `${obdTelemetry.rpm}` : '--' },
              { label: 'Speed (MPH)', val: obdTelemetry?.speedMph != null ? `${obdTelemetry.speedMph.toFixed(0)} mph` : '--' },
              { label: 'Coolant Temp', val: obdTelemetry?.coolantF != null ? `${obdTelemetry.coolantF.toFixed(0)} °F` : '--' },
              { label: 'Turbo Boost', val: obdTelemetry?.boostPsi != null ? `${obdTelemetry.boostPsi.toFixed(1)} psi` : '--' },
              { label: 'Battery Voltage', val: obdTelemetry?.batteryVolts != null ? `${obdTelemetry.batteryVolts.toFixed(2)} V` : '--' },
              { label: 'Engine Load', val: obdTelemetry?.engineLoadPct != null ? `${obdTelemetry.engineLoadPct.toFixed(0)}%` : '--' },
            ].map((g) => (
              <div key={g.label} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3">
                <p className="text-[10px] font-bold uppercase text-slate-500">{g.label}</p>
                <p className="mt-1 text-lg font-black">{g.val}</p>
              </div>
            ))}
          </div>

          {obdTelemetry && obdTelemetry.dtcs.length > 0 && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 space-y-1.5 text-xs">
              <p className="font-extrabold text-rose-500">Decoded Mode 03 Trouble Codes</p>
              {obdTelemetry.dtcs.map((d) => (
                <p key={d.code}>
                  <strong>{d.code}</strong>: {d.title} — {d.cause} ({d.checkStep})
                </p>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2 text-xs">
            <p className="font-bold">EA888 Quick DTC Reference ({Object.keys(AUDI_EA888_DTC_BOOK).length} common B8.5 codes loaded offline)</p>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-[11px] text-slate-600 dark:text-slate-300">
              {Object.entries(AUDI_EA888_DTC_BOOK).slice(0, 6).map(([code, item]) => (
                <p key={code}>
                  <span className="font-mono font-bold">{code}</span>: {item.title}
                </p>
              ))}
            </div>
          </div>

          {/* WebSerial GPS Puck */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  WebSerial USB GPS Puck (NMEA-0183)
                </h3>
                <p className="text-[11px] text-slate-500">{serialStatus || 'Connect u-blox / GlobalSat NMEA USB GPS puck'}</p>
              </div>
              <button
                type="button"
                disabled={!isWebSerialSupported()}
                onClick={() => void handleToggleSerialGps()}
                className={`rounded-xl px-3.5 py-2 font-bold text-white disabled:opacity-40 ${
                  serialActive ? 'bg-rose-600' : 'bg-sky-600'
                }`}
              >
                {serialActive ? 'Disconnect Serial GPS' : 'Connect Serial GPS (9600 baud)'}
              </button>
            </div>
            {serialFix && (
              <p className="font-mono text-[11px]">
                Lat {serialFix.lat?.toFixed(5) ?? '--'} · Lon {serialFix.lon?.toFixed(5) ?? '--'} · Alt {serialFix.altitudeM?.toFixed(1) ?? '--'} m · Sats {serialFix.satellites ?? '--'} · Speed {serialFix.speedMph?.toFixed(1) ?? '--'} mph
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
