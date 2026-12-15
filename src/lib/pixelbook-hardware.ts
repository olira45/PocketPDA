// ============================================================================
// PIXELBOOK & DESKTOP SILICON HARDWARE LAB (WebMIDI + WebBluetooth + WebSerial + Ark Auditor)
// 100% Deterministic, Zero External AI, Eagerly Imported
// ============================================================================

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

// ============================================================================
// A. WEBMIDI USB PIANO CONSERVATORY
// ============================================================================

export function isWebMidiSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof (navigator as { requestMIDIAccess?: unknown }).requestMIDIAccess === 'function';
}

export function midiToNoteName(midi: number): string {
  const safe = Math.max(0, Math.min(127, Math.round(midi)));
  const name = NOTE_NAMES[safe % 12];
  const octave = Math.floor(safe / 12) - 1;
  return `${name}${octave}`;
}

export function midiToFreq(midi: number, referenceA4 = 440): number {
  return referenceA4 * Math.pow(2, (midi - 69) / 12);
}

const INTERVAL_NAMES: Readonly<Record<number, string>> = {
  1: 'Minor 2nd',
  2: 'Major 2nd',
  3: 'Minor 3rd',
  4: 'Major 3rd',
  5: 'Perfect 4th',
  6: 'Tritone',
  7: 'Perfect 5th',
  8: 'Minor 6th',
  9: 'Major 6th',
  10: 'Minor 7th',
  11: 'Major 7th',
  12: 'Octave',
};

const CHORD_PATTERNS: ReadonlyArray<{ label: string; intervals: readonly number[] }> = [
  { label: 'Major 7th', intervals: [0, 4, 7, 11] },
  { label: 'Minor 7th', intervals: [0, 3, 7, 10] },
  { label: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  { label: 'Minor/Major 7th', intervals: [0, 3, 7, 11] },
  { label: 'Diminished 7th', intervals: [0, 3, 6, 9] },
  { label: 'Half-Dim 7th', intervals: [0, 3, 6, 10] },
  { label: 'Major', intervals: [0, 4, 7] },
  { label: 'Minor', intervals: [0, 3, 7] },
  { label: 'Diminished', intervals: [0, 3, 6] },
  { label: 'Augmented', intervals: [0, 4, 8] },
  { label: 'Sus2', intervals: [0, 2, 7] },
  { label: 'Sus4', intervals: [0, 5, 7] },
  { label: 'Power (5)', intervals: [0, 7] },
];

export function identifyChordOrInterval(activeMidiNotes: number[]): string {
  if (!activeMidiNotes || activeMidiNotes.length === 0) return '—';
  const uniqueSorted = Array.from(new Set(activeMidiNotes)).sort((a, b) => a - b);
  if (uniqueSorted.length === 1) {
    return `${midiToNoteName(uniqueSorted[0])} (Single Note)`;
  }
  if (uniqueSorted.length === 2) {
    const semitones = uniqueSorted[1] - uniqueSorted[0];
    const mod = semitones === 12 ? 12 : semitones % 12;
    const label = mod === 0 ? 'Octave / Unison' : INTERVAL_NAMES[mod] ?? `${semitones} st`;
    return `${midiToNoteName(uniqueSorted[0])} + ${midiToNoteName(uniqueSorted[1])} · ${label}`;
  }

  const pitchClasses = Array.from(new Set(uniqueSorted.map((n) => ((n % 12) + 12) % 12)));
  const bassPc = ((uniqueSorted[0] % 12) + 12) % 12;

  // Test roots prioritizing bass pitch class first for cleaner inversion display
  const orderedRoots = [bassPc, ...pitchClasses.filter((pc) => pc !== bassPc)];
  for (const root of orderedRoots) {
    const relSet = new Set(pitchClasses.map((pc) => (pc - root + 12) % 12));
    for (const pat of CHORD_PATTERNS) {
      if (pat.intervals.length === relSet.size && pat.intervals.every((iv) => relSet.has(iv))) {
        const inv = root !== bassPc ? ` / ${NOTE_NAMES[bassPc]}` : '';
        return `${NOTE_NAMES[root]} ${pat.label}${inv}`;
      }
    }
  }
  return uniqueSorted.slice(0, 5).map(midiToNoteName).join(' · ');
}

interface ActiveVoice {
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  osc3: OscillatorNode;
  masterGain: GainNode;
  sustained: boolean;
}

export class PolyphonicSynth {
  private ctx: AudioContext | null = null;
  private voices = new Map<number, ActiveVoice>();
  private sustainDown = false;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setSustain(down: boolean): void {
    this.sustainDown = down;
    if (!down) {
      for (const [midi, v] of Array.from(this.voices.entries())) {
        if (v.sustained) {
          this.stopVoice(midi, v);
        }
      }
    }
  }

  public noteOn(midi: number, velocity = 100): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const existing = this.voices.get(midi);
    if (existing) {
      this.stopVoice(midi, existing);
    }

    const freq = midiToFreq(midi);
    const velNorm = Math.max(0.08, Math.min(1, velocity / 127));
    const peakGain = 0.18 * velNorm;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
    masterGain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain * 0.42), now + 0.45);
    masterGain.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.26, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.09, now);

    osc1.connect(masterGain);
    osc2.connect(g2);
    g2.connect(masterGain);
    osc3.connect(g3);
    g3.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    this.voices.set(midi, { osc1, osc2, osc3, masterGain, sustained: false });
  }

  public noteOff(midi: number): void {
    const v = this.voices.get(midi);
    if (!v) return;
    if (this.sustainDown) {
      v.sustained = true;
      return;
    }
    this.stopVoice(midi, v);
  }

  private stopVoice(midi: number, v: ActiveVoice): void {
    this.voices.delete(midi);
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      v.masterGain.gain.cancelScheduledValues(now);
      v.masterGain.gain.setValueAtTime(Math.max(0.0005, v.masterGain.gain.value), now);
      v.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      v.osc1.stop(now + 0.09);
      v.osc2.stop(now + 0.09);
      v.osc3.stop(now + 0.09);
    } catch {}
  }

  public panicAllOff(): void {
    this.sustainDown = false;
    for (const [midi, v] of Array.from(this.voices.entries())) {
      this.stopVoice(midi, v);
    }
    this.voices.clear();
  }

  public dispose(): void {
    this.panicAllOff();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {}
      this.ctx = null;
    }
  }
}

export interface WebMidiPortSummary {
  id: string;
  name: string;
  manufacturer: string;
  direction: 'input' | 'output';
}

export interface WebMidiCallbacks {
  onPortsChanged: (ports: WebMidiPortSummary[]) => void;
  onNoteOn: (midi: number, velocity: number, portName: string) => void;
  onNoteOff: (midi: number) => void;
  onSustainChange?: (down: boolean) => void;
  onError?: (msg: string) => void;
}

export async function connectWebMidi(callbacks: WebMidiCallbacks): Promise<{
  ports: WebMidiPortSummary[];
  disconnect: () => void;
}> {
  if (!isWebMidiSupported()) {
    throw new Error('WebMIDI API is not supported in this browser. Try Desktop Chrome / Pixelbook Go.');
  }

  const nav = navigator as unknown as {
    requestMIDIAccess: () => Promise<{
      inputs: Map<string, { id: string; name?: string; manufacturer?: string; onmidimessage: ((ev: { data: Uint8Array }) => void) | null }>;
      outputs: Map<string, { id: string; name?: string; manufacturer?: string }>;
      onstatechange: (() => void) | null;
    }>;
  };

  const access = await nav.requestMIDIAccess();

  const collectPorts = (): WebMidiPortSummary[] => {
    const out: WebMidiPortSummary[] = [];
    access.inputs.forEach((inp) => {
      out.push({
        id: inp.id,
        name: inp.name || 'USB MIDI Input',
        manufacturer: inp.manufacturer || 'Class Compliant',
        direction: 'input',
      });
    });
    access.outputs.forEach((outp) => {
      out.push({
        id: outp.id,
        name: outp.name || 'USB MIDI Output',
        manufacturer: outp.manufacturer || 'Class Compliant',
        direction: 'output',
      });
    });
    return out;
  };

  const wireInputs = () => {
    access.inputs.forEach((inp) => {
      const pName = inp.name || 'MIDI Device';
      inp.onmidimessage = (ev: { data: Uint8Array }) => {
        const d = ev.data;
        if (!d || d.length < 2) return;
        const status = d[0] & 0xf0;
        const data1 = d[1];
        const data2 = d.length > 2 ? d[2] : 0;

        if (status === 0x90 && data2 > 0) {
          callbacks.onNoteOn(data1, data2, pName);
        } else if (status === 0x80 || (status === 0x90 && data2 === 0)) {
          callbacks.onNoteOff(data1);
        } else if (status === 0xb0 && data1 === 64) {
          callbacks.onSustainChange?.(data2 >= 64);
        }
      };
    });
    callbacks.onPortsChanged(collectPorts());
  };

  wireInputs();
  access.onstatechange = () => {
    wireInputs();
  };

  return {
    ports: collectPorts(),
    disconnect: () => {
      access.onstatechange = null;
      access.inputs.forEach((inp) => {
        inp.onmidimessage = null;
      });
    },
  };
}

// ============================================================================
// B. WEBBLUETOOTH ELM327 LIVE OBD-II ENGINE (2013 AUDI Q5 2.0T EA888 CPMA/CPMB)
// ============================================================================

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as { bluetooth?: unknown }).bluetooth);
}

export interface ObdDtcItem {
  code: string;
  title: string;
  cause: string;
  checkStep: string;
  severity: 'info' | 'watch' | 'urgent';
}

export interface ObdLiveTelemetry {
  connected: boolean;
  deviceName: string;
  protocol: string;
  rpm: number | null;
  speedKmh: number | null;
  speedMph: number | null;
  coolantC: number | null;
  coolantF: number | null;
  intakeMapKpa: number | null;
  boostPsi: number | null;
  batteryVolts: number | null;
  engineLoadPct: number | null;
  dtcs: ObdDtcItem[];
  lastUpdatedAt: number | null;
  rawLog: string[];
}

export const AUDI_EA888_DTC_BOOK: Readonly<Record<string, Omit<ObdDtcItem, 'code'>>> = {
  P0299: {
    title: 'Turbocharger Underboost (K03)',
    cause: 'Torn N249 diverter valve diaphragm, boost hose clamp leak, or worn wastegate linkage on EA888.',
    checkStep: 'Inspect diverter valve piston seal and intercooler couplers before blaming the K03 turbo.',
    severity: 'watch',
  },
  P2015: {
    title: 'Intake Manifold Runner Position Sensor Range/Performance',
    cause: 'Arm/linkage play or carbon buildup on swirl flap actuator arm (EA888 common wear item).',
    checkStep: 'Verify actuator arm travel at key-on and check linkage ball socket.',
    severity: 'watch',
  },
  P0171: {
    title: 'System Too Lean (Bank 1)',
    cause: 'Torn PCV / fine oil separator diaphragm causing unmetered crankcase vacuum leak.',
    checkStep: 'At warm idle, test oil filler cap suction or listen for PCV diaphragm whistle.',
    severity: 'watch',
  },
  P2187: {
    title: 'System Too Lean at Idle (Bank 1)',
    cause: 'Vacuum leak at PCV breather tube, rear main seal, or loose intake duct clamp.',
    checkStep: 'Check fuel trims at idle vs. 2,500 RPM; trim normalization under load points to vacuum leak.',
    severity: 'watch',
  },
  P0300: {
    title: 'Random / Multiple Cylinder Misfire',
    cause: 'Aged red-top ignition coils, fouled spark plugs, or lean fueling under load.',
    checkStep: 'Inspect spark plug gap (0.032") and swap suspected coil packs to track misfire movement.',
    severity: 'urgent',
  },
  P0301: {
    title: 'Cylinder 1 Misfire Detected',
    cause: 'Coil pack #1 failing, spark plug wear, or carbonized intake valve.',
    checkStep: 'Swap Cylinder 1 and Cylinder 2 coils to confirm if fault moves to P0302.',
    severity: 'urgent',
  },
  P0302: {
    title: 'Cylinder 2 Misfire Detected',
    cause: 'Coil pack #2 failing or fouled plug.',
    checkStep: 'Swap coil #2 with neighbor cylinder and re-scan Mode 03.',
    severity: 'urgent',
  },
  P0303: {
    title: 'Cylinder 3 Misfire Detected',
    cause: 'Coil pack #3 failing or fuel injector deposit.',
    checkStep: 'Check coil #3 connector latch and swap coil to isolate.',
    severity: 'urgent',
  },
  P0304: {
    title: 'Cylinder 4 Misfire Detected',
    cause: 'Coil pack #4 failing or vacuum/oil fouling near rear breather.',
    checkStep: 'Swap coil #4 and inspect plug ceramic insulator.',
    severity: 'urgent',
  },
  P0016: {
    title: 'Camshaft / Crankshaft Position Correlation (Bank 1)',
    cause: 'Timing chain stretch or timing tensioner slack on EA888 — urgent mechanical check!',
    checkStep: 'Avoid high RPM and check timing chain tensioner notch / cam phase adaptation immediately.',
    severity: 'urgent',
  },
  P0420: {
    title: 'Catalyst System Efficiency Below Threshold',
    cause: 'Downstream O2 sensor aging, exhaust flex leak, or worn catalytic substrate.',
    checkStep: 'Check upstream vs. downstream O2 voltage oscillation and flex-pipe soot.',
    severity: 'info',
  },
  P0456: {
    title: 'EVAP System Small Leak Detected',
    cause: 'Loose fuel filler cap gasket or weeping N80 EVAP purge valve.',
    checkStep: 'Clean/reseat fuel cap seal and verify N80 purge solenoid holds vacuum when unpowered.',
    severity: 'info',
  },
};

function cleanObdHex(rawText: string, expectedHeader: string): number[] | null {
  const tokens = rawText
    .toUpperCase()
    .replace(/>/g, ' ')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  const compact = tokens.replace(/\s+/g, '');
  const idx = compact.indexOf(expectedHeader.toUpperCase());
  if (idx === -1) return null;
  const sub = compact.slice(idx);
  const bytes: number[] = [];
  for (let i = 0; i + 1 < sub.length; i += 2) {
    const b = Number.parseInt(sub.slice(i, i + 2), 16);
    if (Number.isNaN(b)) break;
    bytes.push(b);
  }
  return bytes;
}

export function parseObdMode01Response(
  pidHex: string,
  rawText: string
): Partial<ObdLiveTelemetry> {
  const pid = pidHex.toUpperCase().replace(/^0X/, '').padStart(2, '0');
  const bytes = cleanObdHex(rawText, `41${pid}`);
  if (!bytes || bytes.length < 3) return {};

  const a = bytes[2];
  const b = bytes[3] ?? 0;

  if (pid === '0C' && bytes.length >= 4) {
    return { rpm: Math.round(((a * 256 + b) / 4) * 10) / 10 };
  }
  if (pid === '0D') {
    const speedKmh = a;
    return {
      speedKmh,
      speedMph: Math.round(speedKmh * 0.621371 * 10) / 10,
    };
  }
  if (pid === '05') {
    const coolantC = a - 40;
    return {
      coolantC,
      coolantF: Math.round(((coolantC * 9) / 5 + 32) * 10) / 10,
    };
  }
  if (pid === '0B') {
    const intakeMapKpa = a;
    const boostPsi = Math.round((intakeMapKpa - 101.325) * 0.145038 * 10) / 10;
    return { intakeMapKpa, boostPsi };
  }
  if (pid === '42' && bytes.length >= 4) {
    return { batteryVolts: Math.round(((a * 256 + b) / 1000) * 100) / 100 };
  }
  if (pid === '04') {
    return { engineLoadPct: Math.round(((a * 100) / 255) * 10) / 10 };
  }
  return {};
}

export function parseObdMode03Dtcs(rawText: string): ObdDtcItem[] {
  const bytes = cleanObdHex(rawText, '43');
  if (!bytes || bytes.length < 3) return [];

  // ISO 15031 Mode 03: after 0x43, optional byte count or paired DTC bytes; decode pairs
  const startOffset = bytes.length % 2 === 0 ? 2 : 1; // Handle ISO-15765 count byte vs raw K-line
  const prefixes = ['P', 'C', 'B', 'U'] as const;
  const out: ObdDtcItem[] = [];
  const seen = new Set<string>();

  for (let i = startOffset; i + 1 < bytes.length; i += 2) {
    const hi = bytes[i];
    const lo = bytes[i + 1];
    if (hi === 0 && lo === 0) continue;
    const sys = prefixes[(hi >> 6) & 0x03];
    const d1 = (hi >> 4) & 0x03;
    const d2 = hi & 0x0f;
    const d3 = (lo >> 4) & 0x0f;
    const d4 = lo & 0x0f;
    const code = `${sys}${d1}${d2.toString(16).toUpperCase()}${d3.toString(16).toUpperCase()}${d4.toString(16).toUpperCase()}`;
    if (seen.has(code)) continue;
    seen.add(code);

    const known = AUDI_EA888_DTC_BOOK[code];
    out.push({
      code,
      title: known?.title ?? 'Generic OBD-II Fault Code',
      cause: known?.cause ?? 'Refer to B8.5 workshop manual or freeze-frame data.',
      checkStep: known?.checkStep ?? 'Record operating RPM/load freeze frame before clearing.',
      severity: known?.severity ?? 'watch',
    });
  }
  return out;
}

export function runObdDecoderBenchCheck(): {
  passed: boolean;
  summary: string;
  sampleTelemetry: Partial<ObdLiveTelemetry>;
  sampleDtcs: ObdDtcItem[];
} {
  const r1 = parseObdMode01Response('0C', '41 0C 0C 80'); // (12*256+128)/4 = 800 RPM
  const r2 = parseObdMode01Response('05', '41 05 82'); // 130-40 = 90 C
  const r3 = parseObdMode01Response('42', '41 42 37 78'); // 14200 mV = 14.20V
  const dtcs = parseObdMode03Dtcs('43 02 99 01 71'); // P0299 & P0171
  const passed =
    r1.rpm === 800 &&
    r2.coolantC === 90 &&
    r3.batteryVolts === 14.2 &&
    dtcs.some((d) => d.code === 'P0299') &&
    dtcs.some((d) => d.code === 'P0171');
  return {
    passed,
    summary: passed
      ? 'Decoder Verified (Bench Self-Test): 800 RPM, 90°C Coolant, 14.20V, P0299 + P0171 decoded cleanly.'
      : 'Decoder Bench Check failed.',
    sampleTelemetry: { ...r1, ...r2, ...r3 },
    sampleDtcs: dtcs,
  };
}

const ELM_UUID_SERVICES = [
  0xfff0,
  0xffe0,
  0x18f0,
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
] as const;

interface BleCharacteristicLike {
  properties: { notify?: boolean; indicate?: boolean; write?: boolean; writeWithoutResponse?: boolean };
  startNotifications: () => Promise<void>;
  addEventListener: (ev: string, fn: (e: { target: { value: DataView } }) => void) => void;
  writeValue: (data: BufferSource) => Promise<void>;
}

export class Elm327BluetoothClient {
  private device: { name?: string; gatt?: { connected?: boolean; connect: () => Promise<{ getPrimaryServices: () => Promise<Array<{ getCharacteristics: () => Promise<BleCharacteristicLike[]> }>> }>; disconnect: () => void } } | null = null;
  private txChar: BleCharacteristicLike | null = null;
  private rxBuf = '';
  private pendingResolve: ((resp: string) => void) | null = null;
  private pollTimer: number | null = null;
  private telemetry: ObdLiveTelemetry = {
    connected: false,
    deviceName: '',
    protocol: 'ELM327 BLE',
    rpm: null,
    speedKmh: null,
    speedMph: null,
    coolantC: null,
    coolantF: null,
    intakeMapKpa: null,
    boostPsi: null,
    batteryVolts: null,
    engineLoadPct: null,
    dtcs: [],
    lastUpdatedAt: null,
    rawLog: [],
  };

  public async connect(onUpdate: (t: ObdLiveTelemetry) => void): Promise<void> {
    if (!isWebBluetoothSupported()) {
      throw new Error('WebBluetooth is unavailable in this browser. Open on Pixelbook Go / Desktop Chrome over HTTPS.');
    }

    const ble = (navigator as unknown as {
      bluetooth: {
        requestDevice: (opts: { acceptAllDevices?: boolean; filters?: unknown[]; optionalServices: readonly (number | string)[] }) => Promise<Elm327BluetoothClient['device']>;
      };
    }).bluetooth;

    const dev = await ble.requestDevice({
      acceptAllDevices: true,
      optionalServices: ELM_UUID_SERVICES,
    });
    if (!dev?.gatt) throw new Error('Selected BLE adapter does not expose GATT.');
    this.device = dev;

    const server = await dev.gatt.connect();
    const services = await server.getPrimaryServices();
    let rxChar: BleCharacteristicLike | null = null;
    let txChar: BleCharacteristicLike | null = null;

    for (const svc of services) {
      const chars = await svc.getCharacteristics();
      for (const ch of chars) {
        if (!rxChar && (ch.properties.notify || ch.properties.indicate)) rxChar = ch;
        if (!txChar && (ch.properties.write || ch.properties.writeWithoutResponse)) txChar = ch;
      }
    }

    if (!rxChar || !txChar) {
      throw new Error('Could not locate UART TX/RX characteristics on this BLE ELM327 dongle.');
    }
    this.txChar = txChar;

    rxChar.addEventListener('characteristicvaluechanged', (ev) => {
      const dv = ev.target.value;
      const chunk = new TextDecoder().decode(dv);
      this.rxBuf += chunk;
      if (this.rxBuf.includes('>')) {
        const full = this.rxBuf;
        this.rxBuf = '';
        const resolver = this.pendingResolve;
        this.pendingResolve = null;
        resolver?.(full);
      }
    });
    await rxChar.startNotifications();

    this.telemetry = {
      ...this.telemetry,
      connected: true,
      deviceName: dev.name || 'ELM327 BLE Dongle',
      lastUpdatedAt: Date.now(),
    };
    onUpdate({ ...this.telemetry });

    for (const cmd of ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATSP0']) {
      await this.sendCommand(cmd, 2200).catch(() => '');
    }

    const pidQueue = ['010C', '010D', '0105', '010B', '0142', '0104'];
    let idx = 0;
    this.pollTimer = window.setInterval(() => {
      if (!this.telemetry.connected || this.pendingResolve) return;
      const cmd = pidQueue[idx % pidQueue.length];
      idx++;
      void this.sendCommand(cmd, 1500)
        .then((raw) => {
          const patch = parseObdMode01Response(cmd.slice(2), raw);
          this.telemetry = {
            ...this.telemetry,
            ...patch,
            lastUpdatedAt: Date.now(),
            rawLog: [`> ${cmd}: ${raw.trim()}`, ...this.telemetry.rawLog].slice(0, 12),
          };
          onUpdate({ ...this.telemetry });
        })
        .catch(() => {});
    }, 350);
  }

  public async scanDtcs(onUpdate: (t: ObdLiveTelemetry) => void): Promise<ObdDtcItem[]> {
    const raw = await this.sendCommand('03', 3000);
    const dtcs = parseObdMode03Dtcs(raw);
    this.telemetry = {
      ...this.telemetry,
      dtcs,
      lastUpdatedAt: Date.now(),
      rawLog: [`> 03: ${raw.trim()}`, ...this.telemetry.rawLog].slice(0, 12),
    };
    onUpdate({ ...this.telemetry });
    return dtcs;
  }

  private sendCommand(cmd: string, timeoutMs = 2000): Promise<string> {
    if (!this.txChar) return Promise.reject(new Error('ELM327 TX characteristic not connected.'));
    this.rxBuf = '';
    const bytes = new TextEncoder().encode(`${cmd}\r`);
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        if (this.pendingResolve) {
          this.pendingResolve = null;
          reject(new Error(`Timeout on ${cmd}`));
        }
      }, timeoutMs);
      this.pendingResolve = (resp) => {
        window.clearTimeout(timer);
        resolve(resp);
      };
      void this.txChar!.writeValue(bytes).catch((err) => {
        window.clearTimeout(timer);
        this.pendingResolve = null;
        reject(err instanceof Error ? err : new Error('BLE write failed'));
      });
    });
  }

  public disconnect(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.pendingResolve = null;
    this.telemetry = { ...this.telemetry, connected: false };
    try {
      if (this.device?.gatt?.connected) {
        this.device.gatt.disconnect();
      }
    } catch {}
    this.txChar = null;
    this.device = null;
  }
}

// ============================================================================
// C. WEBSERIAL NMEA-0183 USB GPS RECEIVER
// ============================================================================

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as { serial?: unknown }).serial);
}

export interface NmeaFix {
  sentenceType: 'GGA' | 'RMC';
  lat: number | null;
  lon: number | null;
  altitudeM: number | null;
  satellites: number | null;
  fixQuality: number | null;
  speedMph: number | null;
  courseDeg: number | null;
  rawSentence: string;
}

function parseNmeaCoord(val: string, hemi: string): number | null {
  if (!val || !hemi) return null;
  const dot = val.indexOf('.');
  if (dot < 3) return null;
  const degLen = dot - 2;
  const deg = Number.parseFloat(val.slice(0, degLen));
  const min = Number.parseFloat(val.slice(degLen));
  if (!Number.isFinite(deg) || !Number.isFinite(min)) return null;
  let dec = deg + min / 60;
  if (hemi === 'S' || hemi === 'W') dec *= -1;
  return Math.round(dec * 1_000_000) / 1_000_000;
}

export function parseNmeaSentence(sentence: string): NmeaFix | null {
  const clean = sentence.trim();
  if (!clean.startsWith('$')) return null;
  const body = clean.split('*')[0];
  const f = body.split(',');
  const tag = f[0].slice(1).toUpperCase();

  if (tag.endsWith('GGA') && f.length >= 10) {
    const lat = parseNmeaCoord(f[2], f[3]);
    const lon = parseNmeaCoord(f[4], f[5]);
    const fixQuality = Number.parseInt(f[6] || '0', 10);
    const satellites = Number.parseInt(f[7] || '0', 10);
    const altitudeM = f[9] ? Number.parseFloat(f[9]) : null;
    return {
      sentenceType: 'GGA',
      lat,
      lon,
      altitudeM: altitudeM !== null && Number.isFinite(altitudeM) ? altitudeM : null,
      satellites: Number.isFinite(satellites) ? satellites : null,
      fixQuality: Number.isFinite(fixQuality) ? fixQuality : null,
      speedMph: null,
      courseDeg: null,
      rawSentence: clean,
    };
  }

  if (tag.endsWith('RMC') && f.length >= 9) {
    const valid = f[2] === 'A';
    const lat = valid ? parseNmeaCoord(f[3], f[4]) : null;
    const lon = valid ? parseNmeaCoord(f[5], f[6]) : null;
    const knots = f[7] ? Number.parseFloat(f[7]) : NaN;
    const course = f[8] ? Number.parseFloat(f[8]) : NaN;
    return {
      sentenceType: 'RMC',
      lat,
      lon,
      altitudeM: null,
      satellites: null,
      fixQuality: valid ? 1 : 0,
      speedMph: Number.isFinite(knots) ? Math.round(knots * 1.15078 * 10) / 10 : null,
      courseDeg: Number.isFinite(course) ? Math.round(course) : null,
      rawSentence: clean,
    };
  }

  return null;
}

export async function connectWebSerialGps(
  onFix: (fix: NmeaFix) => void,
  onStatus: (msg: string) => void,
  baudRate = 9600
): Promise<{ disconnect: () => void }> {
  if (!isWebSerialSupported()) {
    throw new Error('WebSerial API is not supported in this browser. Open on Pixelbook Go / Desktop Chrome.');
  }

  const serial = (navigator as unknown as {
    serial: {
      requestPort: () => Promise<{
        open: (opts: { baudRate: number }) => Promise<void>;
        close: () => Promise<void>;
        readable: ReadableStream<Uint8Array> | null;
      }>;
    };
  }).serial;

  const port = await serial.requestPort();
  await port.open({ baudRate });
  onStatus(`Serial GPS connected @ ${baudRate} baud. Listening for NMEA-0183…`);

  let stopped = false;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  const decoder = new TextDecoder();
  let lineBuf = '';

  const pump = async () => {
    if (!port.readable) return;
    reader = port.readable.getReader();
    try {
      while (!stopped) {
        const { value, done } = await reader.read();
        if (done || !value) break;
        lineBuf += decoder.decode(value, { stream: true });
        const lines = lineBuf.split(/\r?\n/);
        lineBuf = lines.pop() ?? '';
        for (const ln of lines) {
          const parsed = parseNmeaSentence(ln);
          if (parsed) onFix(parsed);
        }
      }
    } catch (e) {
      if (!stopped) onStatus(`Serial stream ended: ${(e as Error).message || 'disconnected'}`);
    } finally {
      try {
        reader?.releaseLock();
      } catch {}
    }
  };

  void pump();

  return {
    disconnect: () => {
      stopped = true;
      try {
        void reader?.cancel();
      } catch {}
      try {
        void port.close();
      } catch {}
      onStatus('Serial GPS disconnected.');
    },
  };
}

// ============================================================================
// D. 1-CLICK SD/USB ARK FORGE & AUDI J794 MMI 3G+ COMPLIANCE AUDITOR
// ============================================================================

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

export interface DirectoryAuditReport {
  rootName: string;
  totalFiles: number;
  totalDirs: number;
  maxDepth: number;
  totalBytes: number;
  arkFiles: string[];
  hasSha256Companion: boolean;
  cappedAt15k: boolean;
  audiMmiCompliant: boolean;
  warnings: string[];
  recommendations: string[];
}

export interface DirectoryHandleLike {
  name: string;
  values: () => AsyncIterable<{
    kind: 'file' | 'directory';
    name: string;
    getFile?: () => Promise<{ size: number }>;
  }>;
}

export async function auditDirectoryForAudiMmiAndArk(
  dirHandle: DirectoryHandleLike
): Promise<DirectoryAuditReport> {
  const MAX_FILES_WALK = 15000;
  let totalFiles = 0;
  let totalDirs = 0;
  let maxDepth = 0;
  let totalBytes = 0;
  let cappedAt15k = false;
  const arkFiles: string[] = [];
  const allFileNames = new Set<string>();

  const queue: Array<{ handle: DirectoryHandleLike; depth: number }> = [{ handle: dirHandle, depth: 1 }];

  while (queue.length > 0 && totalFiles < MAX_FILES_WALK) {
    const current = queue.shift()!;
    for await (const entry of current.handle.values()) {
      if (totalFiles >= MAX_FILES_WALK) {
        cappedAt15k = true;
        break;
      }
      if (current.depth > maxDepth) maxDepth = current.depth;
      if (entry.kind === 'directory') {
        totalDirs++;
        queue.push({ handle: entry as unknown as DirectoryHandleLike, depth: current.depth + 1 });
      } else {
        totalFiles++;
        allFileNames.add(entry.name);
        if (entry.name.endsWith('.ark.json') || entry.name.endsWith('.ark')) {
          arkFiles.push(entry.name);
        }
        if (typeof entry.getFile === 'function') {
          try {
            const f = await entry.getFile();
            totalBytes += f.size || 0;
          } catch {}
        }
      }
    }
  }

  const hasSha256Companion = arkFiles.some((f) => allFileNames.has(`${f}.sha256`));
  const audiMmiCompliant = totalFiles <= 10000 && maxDepth <= 8;
  const warnings: string[] = [];
  const recommendations: string[] = [];

  if (totalFiles > 10000) {
    warnings.push(`File count (${totalFiles.toLocaleString()}) exceeds 2013 Audi Q5 J794 MMI 3G+ 10,000-file index ceiling.`);
    recommendations.push('Split media playlists or prune node_modules/source trees so total SD files stay <= 10,000.');
  }
  if (maxDepth > 8) {
    warnings.push(`Folder nesting depth (${maxDepth}) exceeds the 8-folder J794 MMI 3G+ traversal limit.`);
    recommendations.push('Keep books, MP3 tracks, and .vcf pins within <= 8 directory levels from root.');
  }
  if (arkFiles.length === 0) {
    recommendations.push('Drop a Pocket PDA USB-C Ark snapshot (.ark.json + .sha256) to arm hardware cold recovery.');
  } else if (!hasSha256Companion) {
    warnings.push('Found .ark snapshot without matching .sha256 checksum companion file.');
  }
  if (audiMmiCompliant) {
    recommendations.push('J794 MMI 3G+ FAT32 SDXC compliant: <= 10,000 files and <= 8 folder levels (128 GB FAT32 cards supported).');
  }

  return {
    rootName: dirHandle.name,
    totalFiles,
    totalDirs,
    maxDepth,
    totalBytes,
    arkFiles,
    hasSha256Companion,
    cappedAt15k,
    audiMmiCompliant,
    warnings,
    recommendations,
  };
}
