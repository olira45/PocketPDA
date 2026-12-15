/**
 * ============================================================================
 * CANONICAL VEHICLE HARDWARE PROFILE — 2013 AUDI Q5 2.0T PREMIUM PLUS
 * Release: Mark VII.1 — Silicon Lab (v7.1.0)
 * Target: src/lib/audi-q5-profile.ts
 * VIN: WA1LFAFP6DA093851 (B8.5 MMI 3G+ Rotary Console)
 * ============================================================================
 */
export type MmiSoftkeyCorner = 'TL' | 'TR' | 'BL' | 'BR';

export interface MmiSoftkeyBinding {
  readonly corner: MmiSoftkeyCorner;
  readonly label: string;
  readonly actionId: string;
}

export interface Obd2TelemetryHook {
  readonly enabled: boolean;
  readonly protocol: 'WEB_BLUETOOTH_ELM327';
  readonly pidVehicleSpeed: '0x0D';
  readonly pidCoolantTemp: '0x05';
  readonly pidControlModuleVoltage: '0x42';
}

export const AUDI_Q5_VEHICLE_PROFILE = {
  releaseTag: 'Mark VII.1 — Silicon Lab (v7.1.0)',
  vin: 'WA1LFAFP6DA093851',
  descriptor: 'WA1LFAFP*DA',
  year: 2013,
  nhtsaDecodedYear: 2014,
  make: 'AUDI',
  manufacturer: 'AUDI AG',
  model: 'Q5',
  trim: 'Premium Plus',
  engine: '2.0T Inline-4 (1984 cc / 220 HP)',
  plant: 'Ingolstadt, Germany',
  chassisGeneration: 'B8.5',
  infotainmentConsole: 'MMI 3G+ Rotary Deck',
  gvwrClass: 'Class 1D: 5,001 - 6,000 lb',
  roadsideVitals: {
    oilSpec: 'VW 502 00 (5W-40 Full Synthetic)',
    oilCapacityQuarts: '4.9 qt',
    tirePsiFront: 33,
    tirePsiRear: 33,
    lugTorqueFtLbs: 103,
    coolantSpec: 'VW G12++ / G13',
    fuelOctane: '91+ AKI Premium',
  },
  safety: {
    parkLockUnlockMaxMph: 3,
    parkLockSuspendMph: 5,
    parkLockHysteresisSamples: 3,
    strictNoCanvasTouch: true,
    requirePttLatchInCabin: true,
  },
  obd2Bridge: {
    enabled: true,
    protocol: 'WEB_BLUETOOTH_ELM327',
    pidVehicleSpeed: '0x0D',
    pidCoolantTemp: '0x05',
    pidControlModuleVoltage: '0x42',
  } as Obd2TelemetryHook,
  controls: {
    rotaryCcw: ['ArrowLeft', 'KeyQ'],
    rotaryCw: ['ArrowRight', 'KeyE'],
    centerPush: ['Enter', 'Space'],
    softkeys: {
      TL: ['F1', 'Digit1', '1'],
      TR: ['F2', 'Digit2', '2'],
      BL: ['F3', 'Digit3', '3'],
      BR: ['F4', 'Digit4', '4'],
    },
    backButton: ['Escape', 'Backspace'],
    menuButton: ['KeyM', 'm', 'M', 'Home'],
  },
  mediaInterfaces: [
    'Dash SD Slot 1',
    'Dash SD Slot 2',
    'Glovebox AMI',
    'Bluetooth A2DP/HFP',
  ],
  localLocationDefault: {
    neighborhood: 'Parkway Village',
    city: 'Memphis',
    state: 'TN',
    lat: 35.0615,
    lng: -89.9082,
  },
} as const;

export type AudiQ5VehicleProfile = typeof AUDI_Q5_VEHICLE_PROFILE;
