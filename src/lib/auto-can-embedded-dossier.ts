// src/lib/auto-can-embedded-dossier.ts — Mark VI Colossal v6.1.6 (Domain III)
// 5-Module Automotive Embedded Systems Corpus, UDS Bitwise Inspector, SocketCAN Differential Lab & SecOC Defense

export interface LongCodingBitDescriptor {
  readonly byteIndex: number;
  readonly bitIndex: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  readonly bitMaskHex: string;
  readonly isSet: boolean;
  readonly featureLabel: string;
}

const VAG_B85_SAMPLE_BIT_LABELS: Readonly<Record<string, string>> = {
  '0:1': 'Byte 0 Bit 1: Acoustic Lock/Unlock Confirmation Chime',
  '0:2': 'Byte 0 Bit 2: Auto-Lock Doors Above 15 km/h (9 MPH)',
  '1:4': 'Byte 1 Bit 4: Comfort Window Roll-Up via Key Fob Hold',
  '2:4': 'Byte 2 Bit 4: Instrument Cluster Gauge Needle Sweep (Staging)',
  '3:0': 'Byte 3 Bit 0: Lap Timer & Oil Temperature Readout in DIS',
  '4:2': 'Byte 4 Bit 2: LED Daytime Running Lights (DRL) Active with Tail Lamps',
  '5:5': 'Byte 5 Bit 5: Reverse Gear Passenger Mirror Curb-Dip Memory'
};

export function inspectLongCodingHexString(hexString: string): {
  readonly bytesHex: readonly string[];
  readonly bytesBinary: readonly string[];
  readonly bitDescriptors: readonly LongCodingBitDescriptor[];
} {
  const tokens = hexString
    .trim()
    .split(/[\s,:-]+/)
    .filter((t) => /^[0-9A-Fa-f]{1,2}$/.test(t))
    .map((t) => t.toUpperCase().padStart(2, '0'));

  const bytesBinary: string[] = [];
  const bitDescriptors: LongCodingBitDescriptor[] = [];

  tokens.forEach((hexByte, byteIdx) => {
    const num = parseInt(hexByte, 16);
    bytesBinary.push(num.toString(2).padStart(8, '0'));

    for (let b = 0; b < 8; b++) {
      const bitIndex = b as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
      const isSet = (num & (1 << bitIndex)) !== 0;
      const label =
        VAG_B85_SAMPLE_BIT_LABELS[`${byteIdx}:${bitIndex}`] ??
        `Byte ${byteIdx} Bit ${bitIndex}: Factory NVRAM Calibration Flag`;
      bitDescriptors.push({
        byteIndex: byteIdx,
        bitIndex,
        bitMaskHex: `0x${(1 << bitIndex).toString(16).toUpperCase().padStart(2, '0')}`,
        isSet,
        featureLabel: label
      });
    }
  });

  return { bytesHex: tokens, bytesBinary, bitDescriptors };
}

export function toggleLongCodingBit(hexString: string, targetByte: number, targetBit: number): string {
  const { bytesHex } = inspectLongCodingHexString(hexString);
  const updated = bytesHex.map((hex, idx) => {
    if (idx !== targetByte) return hex;
    const val = parseInt(hex, 16) ^ (1 << targetBit);
    return val.toString(16).toUpperCase().padStart(2, '0');
  });
  return updated.join(' ');
}

export interface UdsSeedKeyWalkthrough {
  readonly step1RequestHex: string;
  readonly step2SimulatedSeedHex: string;
  readonly step3DerivedKeyHex: string;
  readonly step4ResponseHex: string;
  readonly explanation: string;
}

export function simulateEducationalUds0x27Handshake(seed32Bit = 0x4A9C12F0): UdsSeedKeyWalkthrough {
  const derived = ((seed32Bit ^ 0x5A5AA5A5) >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const seedHex = (seed32Bit >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const splitBytes = (h: string) => `${h.slice(0, 2)} ${h.slice(2, 4)} ${h.slice(4, 6)} ${h.slice(6, 8)}`;

  return {
    step1RequestHex: '27 01 (Tester -> ECU: Request Security Seed Level 1)',
    step2SimulatedSeedHex: `67 01 ${splitBytes(seedHex)} (ECU -> Tester: 4-Byte Random Challenge Seed)`,
    step3DerivedKeyHex: `27 02 ${splitBytes(derived)} (Tester -> ECU: Send Computed 4-Byte Response Key)`,
    step4ResponseHex: '67 02 34 (ECU -> Tester: Positive Response — Security Session Unlocked)',
    explanation:
      'Instead of sending a static password over the CAN bus that could be sniffed and replayed, UDS Service 0x27 uses a dynamic Challenge-Response (Seed-Key) handshake.'
  };
}

export interface SimulatedCanFrame {
  readonly canIdHex: string;
  readonly subsystem: string;
  readonly dlc: number;
  readonly baselineBytesHex: readonly string[];
  readonly triggeredBytesHex: readonly string[];
  readonly changedByteIndices: readonly number[];
  readonly engineeringDecode: string;
}

export const SOCKETCAN_DIFFERENTIAL_SANDBOX_FRAMES: ReadonlyArray<SimulatedCanFrame> = [
  {
    canIdHex: '0x280',
    subsystem: 'Bosch MED17 Powertrain Bus (EA888 Gen 2 RPM & Torque)',
    dlc: 8,
    baselineBytesHex: ['49', '0E', 'B0', '04', '20', '00', '1A', '8C'],
    triggeredBytesHex: ['49', '1C', '20', '04', '68', '00', '1A', 'D4'],
    changedByteIndices: [1, 2, 4, 7],
    engineeringDecode: 'Bytes 1–2 (0x1C20 / 4) = 1,800 RPM; Byte 4 (0x68) = Requested Driver Torque Demand.'
  },
  {
    canIdHex: '0x291',
    subsystem: 'J393 Central Convenience Module (Door Latch & Lock State)',
    dlc: 6,
    baselineBytesHex: ['00', '01', '80', '00', '44', '10'],
    triggeredBytesHex: ['00', '0F', '80', '00', '44', '1E'],
    changedByteIndices: [1, 5],
    engineeringDecode: 'Byte 1 bitmask shifted 0x01 -> 0x0F (All 4 door locking actuators confirmed latched); Byte 5 = rolling CRC.'
  },
  {
    canIdHex: '0x461',
    subsystem: 'B8.5 MMI Center Console Rotary Knob & Media Bridge',
    dlc: 8,
    baselineBytesHex: ['10', '00', '00', '80', '00', '00', '00', '90'],
    triggeredBytesHex: ['10', '01', '03', '80', '00', '00', '00', '94'],
    changedByteIndices: [1, 2, 7],
    engineeringDecode: 'Byte 1 = Rotary encoder clockwise delta (+1 click); Byte 2 = 3 detents; intercepted by LVDS/CAN CarPlay bridges.'
  }
];

export interface AutoCyberDefenseItem {
  readonly id: string;
  readonly threatName: string;
  readonly technicalMechanism: string;
  readonly modernCryptographicStandard: string;
  readonly ownerActionableDefense: string;
}

export const AUTO_CYBER_DEFENSE_CHECKLIST: ReadonlyArray<AutoCyberDefenseItem> = [
  {
    id: 'DEF-RELAY-J393',
    threatName: '125 kHz / 315–433 MHz Proximity Key Relay Attack',
    technicalMechanism: 'Thieves hold a relay amplifier near your front door to bridge the 125 kHz wake-up ping from the car’s J393 module to a key fob sitting on your kitchen counter.',
    modernCryptographicStandard: 'Ultra-Wideband (UWB, IEEE 802.15.4z) nanosecond Time-of-Flight (ToF) bounding—measuring the speed of light so a relayed signal taking >10 nanoseconds is rejected.',
    ownerActionableDefense: 'Store your proximity key fob inside a Faraday-shielded pouch or metal tin at night, and never leave fobs within 10 feet of the front entry door.'
  },
  {
    id: 'DEF-CAN-INJECTION',
    threatName: 'Exterior Headlight / Bumper CAN-Bus Injection',
    technicalMechanism: 'Attackers peel back a front wheel-arch liner to tap exposed smart-headlight CAN wires and inject fake unlock frames onto an unauthenticated body bus.',
    modernCryptographicStandard: 'AUTOSAR SecOC (Secure Onboard Communication) on CAN FD (64-byte payloads) appending a rolling Freshness Value + 128-bit AES-CMAC signature to every critical frame.',
    ownerActionableDefense: 'Park in well-lit or garaged areas, inspect wheel-arch liner clips during routine washes, and engage physical steering or OBD-II port locks on high-risk trips.'
  },
  {
    id: 'DEF-OBD-GATEWAY',
    threatName: 'Unauthorized OBD-II Port Programming & Dongle Snooping',
    technicalMechanism: 'Leaving an always-on Bluetooth ELM327 dongle plugged into the 16-pin OBD-II port with a default 1234 PIN allows parking-lot pairing to the vehicle diagnostic bus.',
    modernCryptographicStandard: 'UN ECE Regulation R155 & VAG SFD (Schutz Fahrzeug Diagnose) / Hardware Security Gateways (SGW) requiring signed cryptographic tokens for write sessions.',
    ownerActionableDefense: 'Unplug Bluetooth OBD-II scanners whenever you finish a diagnostic session, or install a keyed metal OBD-II port cap.'
  }
];
