/**
 * ============================================================================
 * NMEA 0183 USB-SERIAL GPS TRANSPORT ADAPTER
 * Target: src/lib/adapters/nmea-gps-adapter.ts
 * ============================================================================
 */

import type {
  A2UIPayload,
  BusExecutionResult,
  GpsLocationTraitAttributes,
  HardwareDeviceNode,
  HardwareTraitEvent,
  NmeaAdapterConfig,
  TransportAdapter,
  UnifiedBusCapability,
} from '../tinpet-os';

const KNOTS_TO_KMH = 1.852;
const MIN_TRUSTED_SATELLITES = 4;

export function verifyNmeaChecksum(rawLine: string): boolean {
  const line = rawLine.trim();
  if (line.length < 6) return false;
  if (line[0] !== '$' && line[0] !== '!') return false;
  const starIdx = line.indexOf('*');
  if (starIdx === -1 || starIdx + 3 > line.length) return false;
  const hex = line.slice(starIdx + 1, starIdx + 3);
  if (!/^[0-9a-fA-F]{2}$/.test(hex)) return false;

  let calculated = 0;
  for (let i = 1; i < starIdx; i += 1) {
    calculated ^= line.charCodeAt(i);
  }
  const transmitted = parseInt(hex, 16);
  return calculated === transmitted;
}

export function parseNmeaCoordinate(raw: string, hemisphere: string): number | null {
  if (!raw || !hemisphere) return null;
  const dotIdx = raw.indexOf('.');
  if (dotIdx < 3) return null;
  const degDigits = dotIdx - 2;
  const degrees = Number(raw.slice(0, degDigits));
  const minutes = Number(raw.slice(degDigits));
  if (!Number.isFinite(degrees) || !Number.isFinite(minutes) || minutes < 0 || minutes >= 60) {
    return null;
  }
  const decimal = degrees + minutes / 60;
  const hemi = hemisphere.toUpperCase();
  if (hemi === 'S' || hemi === 'W') return -decimal;
  if (hemi === 'N' || hemi === 'E') return decimal;
  return null;
}

export class NmeaGpsAdapter implements TransportAdapter<NmeaAdapterConfig> {
  public readonly id = 'gps_ublox';
  public readonly transport = 'USB_SERIAL_NMEA' as const;

  private config: NmeaAdapterConfig | null = null;
  private listeners = new Set<(event: HardwareTraitEvent) => void>();
  private lineBuffer = '';
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private rmcActive = true;
  private running = false;

  private attrs: GpsLocationTraitAttributes = {
    latitude: null,
    longitude: null,
    altitudeMeters: null,
    speedKmh: null,
    headingDeg: null,
    satellitesInUse: 0,
    hdop: 99.9,
    xorChecksumValid: false,
    fixQuality: 'NO_FIX',
    hasTrustedFix: false,
    lastFixAt: null,
  };

  public async start(config: NmeaAdapterConfig): Promise<void> {
    this.config = config;
    this.running = true;
    this.armWatchdog();
  }

  public async stop(): Promise<void> {
    this.running = false;
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    this.lineBuffer = '';
  }

  public feedChunk(chunk: string): void {
    this.lineBuffer += chunk;
    let nlIdx = this.lineBuffer.indexOf('\n');
    while (nlIdx !== -1) {
      const line = this.lineBuffer.slice(0, nlIdx).replace(/\r$/, '');
      this.lineBuffer = this.lineBuffer.slice(nlIdx + 1);
      if (line.length > 0) {
        this.feedLine(line);
      }
      nlIdx = this.lineBuffer.indexOf('\n');
    }
  }

  public feedLine(rawLine: string): void {
    if (!this.config) return;
    const line = rawLine.trim();
    if (!line.startsWith('$')) return;

    const checksumValid = verifyNmeaChecksum(line);
    if (this.config.requireXorChecksum && !checksumValid) {
      return;
    }

    const starIdx = line.indexOf('*');
    const body = starIdx === -1 ? line.slice(1) : line.slice(1, starIdx);
    const fields = body.split(',');
    const address = fields[0] ?? '';
    if (address.length < 5) return;

    const sentenceType = address.slice(2, 5).toUpperCase();
    const prevTrusted = this.attrs.hasTrustedFix;

    if (sentenceType === 'GGA') {
      this.applyGga(fields, checksumValid);
    } else if (sentenceType === 'RMC') {
      this.applyRmc(fields, checksumValid);
    } else {
      return;
    }

    const nowTrusted = this.attrs.hasTrustedFix;
    if (nowTrusted) {
      this.armWatchdog();
    }

    if (!prevTrusted && nowTrusted) {
      this.emitEvent('FixAcquired', this.attrs);
    } else if (prevTrusted && !nowTrusted) {
      this.emitEvent('FixLost', { reason: 'FIX_DEGRADED', hdop: this.attrs.hdop });
    }
  }

  public getAttributes(): GpsLocationTraitAttributes {
    return this.attrs;
  }

  public getDevices(): readonly HardwareDeviceNode[] {
    return [
      {
        id: this.id,
        roomId: 'room.cabin',
        primaryDeviceType: 'GNSS_RECEIVER',
        transport: this.transport,
        online: this.running,
        traits: [
          {
            clusterId: 'trait.location',
            attributes: this.attrs as unknown as Record<string, unknown>,
            commandNames: ['get_fix'],
            eventNames: ['FixAcquired', 'FixLost'],
          },
        ],
      },
    ];
  }

  public toBusCapabilities(): readonly UnifiedBusCapability[] {
    const getFix: UnifiedBusCapability<Record<string, never>, GpsLocationTraitAttributes> = {
      address: 'device.gps_ublox.get_fix',
      sourceKind: 'HARDWARE_TRAIT',
      roomOrDeviceId: this.id,
      summary: 'Read current GPS coordinates, speed, heading, HDOP, and trusted-fix status.',
      keywords: ['gps', 'location', 'fix', 'coordinates', 'speed', 'heading', 'satellites'],
      uriPatterns: ['geo.offline:*'],
      riskTier: 'READ_ONLY',
      offlineCapable: true,
      allowedModalities: ['POCKET_PDA', 'CAR_DESK', 'HEADLESS_VOICE', 'POCKET_STATION_DOCK'],
      inputSchema: { type: 'object', properties: {}, required: [] },
      execute: async (): Promise<BusExecutionResult<GpsLocationTraitAttributes>> => {
        const ui = this.buildA2UIPayload(this.attrs);
        return {
          ok: true,
          address: 'device.gps_ublox.get_fix',
          data: this.attrs,
          ui,
          latencyMs: 0,
        };
      },
    };
    return [getFix];
  }

  public onTraitEvent(listener: (event: HardwareTraitEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private applyGga(fields: string[], checksumValid: boolean): void {
    const lat = parseNmeaCoordinate(fields[2] ?? '', fields[3] ?? '');
    const lon = parseNmeaCoordinate(fields[4] ?? '', fields[5] ?? '');
    const qualityCode = parseInt(fields[6] ?? '0', 10);
    const sats = parseInt(fields[7] ?? '0', 10);
    const hdopRaw = fields[8] ? Number(fields[8]) : 99.9;
    const altRaw = fields[9] ? Number(fields[9]) : null;

    const fixQuality: GpsLocationTraitAttributes['fixQuality'] =
      qualityCode === 2 || qualityCode === 4 || qualityCode === 5
        ? 'DGPS'
        : qualityCode === 1
          ? sats >= MIN_TRUSTED_SATELLITES
            ? 'GPS_3D'
            : 'GPS_2D'
          : 'NO_FIX';

    const hdop = Number.isFinite(hdopRaw) ? hdopRaw : 99.9;
    const satellitesInUse = Number.isFinite(sats) ? sats : 0;
    const hasTrustedFix = this.computeTrustedFix(
      checksumValid,
      fixQuality,
      hdop,
      satellitesInUse,
      lat,
      lon,
    );

    this.attrs = {
      ...this.attrs,
      latitude: lat,
      longitude: lon,
      altitudeMeters: altRaw !== null && Number.isFinite(altRaw) ? altRaw : this.attrs.altitudeMeters,
      satellitesInUse,
      hdop,
      xorChecksumValid: checksumValid,
      fixQuality,
      hasTrustedFix,
      lastFixAt: hasTrustedFix ? Date.now() : this.attrs.lastFixAt,
    };
  }

  private applyRmc(fields: string[], checksumValid: boolean): void {
    const status = (fields[2] ?? 'V').toUpperCase();
    this.rmcActive = status === 'A';
    const lat = parseNmeaCoordinate(fields[3] ?? '', fields[4] ?? '');
    const lon = parseNmeaCoordinate(fields[5] ?? '', fields[6] ?? '');
    const speedKnots = fields[7] ? Number(fields[7]) : null;
    const courseDeg = fields[8] ? Number(fields[8]) : null;

    const nextLat = lat ?? this.attrs.latitude;
    const nextLon = lon ?? this.attrs.longitude;
    const hasTrustedFix = this.computeTrustedFix(
      checksumValid,
      this.attrs.fixQuality,
      this.attrs.hdop,
      this.attrs.satellitesInUse,
      nextLat,
      nextLon,
    );

    this.attrs = {
      ...this.attrs,
      latitude: nextLat,
      longitude: nextLon,
      speedKmh:
        speedKnots !== null && Number.isFinite(speedKnots)
          ? Math.round(speedKnots * KNOTS_TO_KMH * 10) / 10
          : this.attrs.speedKmh,
      headingDeg:
        courseDeg !== null && Number.isFinite(courseDeg) ? courseDeg : this.attrs.headingDeg,
      xorChecksumValid: checksumValid,
      hasTrustedFix,
      lastFixAt: hasTrustedFix ? Date.now() : this.attrs.lastFixAt,
    };
  }

  private computeTrustedFix(
    checksumValid: boolean,
    fixQuality: GpsLocationTraitAttributes['fixQuality'],
    hdop: number,
    satellitesInUse: number,
    lat: number | null,
    lon: number | null,
  ): boolean {
    const maxHdop = this.config?.maxTrustedHdop ?? 2.0;
    return (
      checksumValid &&
      this.rmcActive &&
      fixQuality !== 'NO_FIX' &&
      hdop <= maxHdop &&
      satellitesInUse >= MIN_TRUSTED_SATELLITES &&
      lat !== null &&
      lon !== null
    );
  }

  private buildA2UIPayload(a: GpsLocationTraitAttributes): A2UIPayload<GpsLocationTraitAttributes> {
    if (!a.hasTrustedFix || a.latitude === null || a.longitude === null) {
      return {
        cardType: 'gps.fix',
        spoken: `No trusted GPS fix yet. Tracking ${a.satellitesInUse} satellites with HDOP ${a.hdop.toFixed(1)}.`,
        glanceable: {
          headline: 'Searching for GPS',
          subline: `${a.satellitesInUse} sats • HDOP ${a.hdop.toFixed(1)}`,
          badge: a.fixQuality,
        },
        rich: { component: 'GpsFixCard', props: a },
      };
    }

    const speedText = a.speedKmh !== null ? `${a.speedKmh.toFixed(0)} km/h` : '0 km/h';
    return {
      cardType: 'gps.fix',
      spoken: `GPS locked on ${a.satellitesInUse} satellites. Speed ${speedText}.`,
      glanceable: {
        headline: speedText,
        subline: `${a.latitude.toFixed(4)}, ${a.longitude.toFixed(4)}`,
        badge: `${a.satellitesInUse} SATS`,
      },
      rich: { component: 'GpsFixCard', props: a },
    };
  }

  private armWatchdog(): void {
    if (this.watchdogTimer) clearTimeout(this.watchdogTimer);
    if (!this.running || !this.config) return;
    this.watchdogTimer = setTimeout(() => {
      if (this.attrs.hasTrustedFix) {
        this.attrs = { ...this.attrs, hasTrustedFix: false, fixQuality: 'NO_FIX' };
        this.emitEvent('FixLost', { reason: 'TIMEOUT', timeoutMs: this.config?.fixLostTimeoutMs });
      }
    }, this.config.fixLostTimeoutMs);
  }

  private emitEvent(eventName: string, payload: unknown): void {
    const event: HardwareTraitEvent = {
      deviceId: this.id,
      clusterId: 'trait.location',
      eventName,
      timestamp: Date.now(),
      payload: payload as Record<string, unknown>,
    };
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}
