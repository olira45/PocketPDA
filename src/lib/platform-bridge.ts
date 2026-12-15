import { callAndroidAsync, type AndroidBridgeApi, type PdaReminder } from './pda-db';

export type DeviceViewportClass = 'mobile' | 'tablet' | 'laptop' | 'wide-desktop';

export function getNativeBridge(): AndroidBridgeApi | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.AndroidBridge ?? null;
  } catch {
    return null;
  }
}

export function isAndroidAppRuntime(): boolean {
  try {
    return Boolean(getNativeBridge()?.isAndroidApp?.());
  } catch {
    return false;
  }
}

export function isAndroidLocalHost(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(isAndroidAppRuntime() || getNativeBridge() || window.location.hostname === 'pocket-library.local');
}

export function getDeviceViewportClass(width?: number): DeviceViewportClass {
  const w = typeof width === 'number' ? width : typeof window !== 'undefined' ? window.innerWidth : 1024;
  if (w >= 1440) return 'wide-desktop';
  if (w >= 1024) return 'laptop';
  if (w >= 768) return 'tablet';
  return 'mobile';
}

export function isWideViewport(width?: number): boolean {
  const cls = getDeviceViewportClass(width);
  return cls === 'laptop' || cls === 'wide-desktop';
}

export function confirmNativeBootOk(): void {
  try {
    getNativeBridge()?.confirmBootOk?.();
  } catch {}
}

export function setNativeSystemTheme(isDark: boolean): void {
  try {
    getNativeBridge()?.setTheme?.(isDark);
  } catch {}
}

export function prepareNativeAudioCapture(): void {
  try {
    const b = getNativeBridge() as (AndroidBridgeApi & { prepareAudioCapture?: () => void }) | null;
    b?.prepareAudioCapture?.();
  } catch {}
}

export function getNativeAppVersion(): string | null {
  try {
    const v = getNativeBridge()?.getAppVersion?.();
    return v && /^\d+\.\d+\.\d+/.test(v.trim()) ? v.trim() : null;
  } catch {
    return null;
  }
}

export function getNativeOtaStatusRaw(): string | null {
  try {
    return getNativeBridge()?.getOtaStatusJson?.() || null;
  } catch {
    return null;
  }
}

export function triggerNativeOtaSync(reqId: string, remoteBaseUrl: string): void {
  getNativeBridge()?.checkAndApplyOtaUpdate?.(reqId, remoteBaseUrl);
}

export function reloadNativeLiveApp(): boolean {
  const b = getNativeBridge();
  if (b?.reloadLiveApp) {
    b.reloadLiveApp();
    return true;
  }
  return false;
}

export function syncPlatformAlarm(reminder: PdaReminder, requestCode: number): void {
  try {
    const b = getNativeBridge();
    if (!b) return;
    if (reminder.enabled) {
      if (typeof b.scheduleNativeAlert === 'function') {
        b.scheduleNativeAlert(
          requestCode,
          reminder.id,
          reminder.title,
          reminder.body || 'Pocket PDA Reminder',
          reminder.triggerAt,
          reminder.repeat === 'daily'
        );
      } else {
        b.scheduleReminder?.(
          reminder.id,
          reminder.title,
          reminder.body || 'Pocket PDA Reminder',
          reminder.triggerAt,
          reminder.repeat
        );
      }
    } else if (typeof b.cancelNativeAlert === 'function') {
      b.cancelNativeAlert(requestCode);
    } else {
      b.cancelReminder?.(reminder.id);
    }
  } catch {}
}

export function cancelPlatformAlarm(id: string, requestCode: number): void {
  try {
    const b = getNativeBridge();
    if (typeof b?.cancelNativeAlert === 'function') {
      b.cancelNativeAlert(requestCode);
    }
    b?.cancelReminder?.(id);
  } catch {}
}

export function dismissPlatformNotification(id: string, triggerAtMs = 0): void {
  try {
    getNativeBridge()?.dismissNotification?.(id, triggerAtMs);
  } catch {}
}

export function savePlatformTextFile(filename: string, mimeType: string, content: string): boolean {
  const b = getNativeBridge();
  if (b?.saveExportFile) {
    b.saveExportFile(filename, mimeType, content);
    return true;
  }
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

export function savePlatformBinaryFile(filename: string, mimeType: string, base64: string, bytes: Uint8Array): boolean {
  const b = getNativeBridge();
  if (b?.saveBinaryFile) {
    b.saveBinaryFile(filename, mimeType, base64);
    return true;
  }
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

// ============================================================================
// WAVE B HARDWARE SILICON BRIDGE (Pixel 6 Sensors, Titan M2, NFC, USB OTG, Dream)
// ============================================================================

export interface SensorCapabilities {
  barometer?: boolean;
  barometerName?: string;
  barometerVendor?: string;
  accelerometer?: boolean;
  accelerometerName?: string;
  gyroscope?: boolean;
  gyroscopeName?: string;
  magnetometer?: boolean;
  magnetometerName?: string;
  rotationVector?: boolean;
  light?: boolean;
  lightName?: string;
}

export interface NativeSensorFrame {
  timestampMs: number;
  hasPressure: boolean;
  pressureHpa: number;
  altitudeMeters: number;
  trendDeltaHpa: number;
  stormForecast: string;
  hasAccel: boolean;
  ax: number;
  ay: number;
  az: number;
  hasGyro: boolean;
  gx: number;
  gy: number;
  gz: number;
  pitchDeg: number;
  rollDeg: number;
  rmsAccelG: number;
  dominantHz: number;
  hasMag: boolean;
  mx: number;
  my: number;
  mz: number;
  magMicroTesla: number;
  azimuthDeg: number;
  hasLight: boolean;
  lux: number;
  elapsedMs: number;
}

export interface TitanBiometricStatus {
  supported: boolean;
  strongBoxBacked: boolean;
  hasWrappedKey: boolean;
  sdkInt: number;
}

export interface TitanBiometricResult extends Record<string, unknown> {
  ok: boolean;
  strongBoxBacked?: boolean;
  passphrase?: string;
  error?: string;
  invalidated?: boolean;
}

export interface NfcStatus {
  available: boolean;
  enabled: boolean;
}

export interface NfcTransformEvent {
  uri: string;
  target: string;
  rawText: string;
}

export interface NfcWriteResult extends Record<string, unknown> {
  ok: boolean;
  uri?: string;
  tech?: string;
  error?: string;
}

export interface UsbOtgDeviceInfo {
  productName: string;
  manufacturerName: string;
  vendorId: number;
  productId: number;
  deviceClass: number;
  interfaceCount: number;
}

export interface UsbOtgStatus {
  count: number;
  devices: UsbOtgDeviceInfo[];
  savedTreeUri: string;
}

export interface UsbOtgTreeResult extends Record<string, unknown> {
  ok: boolean;
  treeUri?: string;
  fileCount?: number;
  arkFiles?: string[];
  hasPocketPdaFolder?: boolean;
  error?: string;
}

export interface UsbOtgWriteResult extends Record<string, unknown> {
  ok: boolean;
  filename?: string;
  bytesWritten?: number;
  treeUri?: string;
  error?: string;
}

export interface HardwareCapabilitiesSnapshot {
  sensors: SensorCapabilities;
  biometric: TitanBiometricStatus;
  nfc: NfcStatus;
  usbOtg: UsbOtgStatus;
  dreamServiceSupported: boolean;
}

function parseJsonPayload<T>(raw: string | Record<string, unknown>): T | null {
  try {
    if (typeof raw === 'string') {
      return JSON.parse(raw) as T;
    }
    return raw as unknown as T;
  } catch {
    return null;
  }
}

export function getHardwareCapabilities(): HardwareCapabilitiesSnapshot | null {
  try {
    const raw = getNativeBridge()?.getHardwareCapabilitiesJson?.();
    if (!raw) return null;
    return JSON.parse(raw) as HardwareCapabilitiesSnapshot;
  } catch {
    return null;
  }
}

const sensorListeners = new Set<(frame: NativeSensorFrame) => void>();
let sensorHookAttached = false;

function ensureSensorHook(): void {
  if (typeof window === 'undefined' || sensorHookAttached) return;
  sensorHookAttached = true;
  window.__pocketSensorFrame = (payload) => {
    const parsed = parseJsonPayload<NativeSensorFrame>(payload);
    if (!parsed) return;
    sensorListeners.forEach((cb) => {
      try {
        cb(parsed);
      } catch {}
    });
  };
}

export function subscribeNativeSensors(listener: (frame: NativeSensorFrame) => void): () => void {
  ensureSensorHook();
  const wasEmpty = sensorListeners.size === 0;
  sensorListeners.add(listener);
  if (wasEmpty) {
    try {
      getNativeBridge()?.startNativeSensors?.();
    } catch {}
  }
  return () => {
    sensorListeners.delete(listener);
    if (sensorListeners.size === 0) {
      try {
        getNativeBridge()?.stopNativeSensors?.();
      } catch {}
    }
  };
}

export function getTitanBiometricStatus(): TitanBiometricStatus | null {
  try {
    const raw = getNativeBridge()?.getBiometricVaultStatusJson?.();
    if (!raw) return null;
    return JSON.parse(raw) as TitanBiometricStatus;
  } catch {
    return null;
  }
}

export async function enrollTitanBiometricVault(passphrase: string): Promise<TitanBiometricResult> {
  const b = getNativeBridge();
  if (!b?.enrollBiometricVaultKey) {
    return { ok: false, error: 'Titan M2 Biometric Vault is only available in the Pocket PDA Android app.' };
  }
  return await callAndroidAsync<TitanBiometricResult>(
    (reqId) => b.enrollBiometricVaultKey?.(reqId, passphrase),
    60000
  );
}

export async function unlockTitanBiometricVault(): Promise<TitanBiometricResult> {
  const b = getNativeBridge();
  if (!b?.unlockBiometricVaultKey) {
    return { ok: false, error: 'Titan M2 Biometric Vault is only available in the Pocket PDA Android app.' };
  }
  return await callAndroidAsync<TitanBiometricResult>(
    (reqId) => b.unlockBiometricVaultKey?.(reqId),
    60000
  );
}

export function clearTitanBiometricVault(): void {
  try {
    getNativeBridge()?.clearBiometricVaultKey?.();
  } catch {}
}

export async function armNfcTagWrite(uriPayload: string): Promise<NfcWriteResult> {
  const b = getNativeBridge();
  if (!b?.armNfcWrite) {
    return { ok: false, error: 'NFC hardware writer is only available in the Pocket PDA Android app.' };
  }
  return await callAndroidAsync<NfcWriteResult>(
    (reqId) => b.armNfcWrite?.(reqId, uriPayload),
    45000
  );
}

export function cancelNfcTagWrite(): void {
  try {
    getNativeBridge()?.cancelNfcWrite?.();
  } catch {}
}

const nfcListeners = new Set<(ev: NfcTransformEvent) => void>();
let nfcHookAttached = false;

function ensureNfcHook(): void {
  if (typeof window === 'undefined' || nfcHookAttached) return;
  nfcHookAttached = true;
  window.__pocketNfcTransform = (payload) => {
    const parsed = parseJsonPayload<NfcTransformEvent>(payload);
    if (!parsed) return;
    nfcListeners.forEach((cb) => {
      try {
        cb(parsed);
      } catch {}
    });
  };
}

export function subscribeNfcTransform(listener: (ev: NfcTransformEvent) => void): () => void {
  ensureNfcHook();
  nfcListeners.add(listener);
  return () => {
    nfcListeners.delete(listener);
  };
}

export function getUsbOtgDevices(): UsbOtgStatus | null {
  try {
    const raw = getNativeBridge()?.getUsbOtgDevicesJson?.();
    if (!raw) return null;
    return JSON.parse(raw) as UsbOtgStatus;
  } catch {
    return null;
  }
}

export async function pickUsbOtgArkFolder(): Promise<UsbOtgTreeResult> {
  const b = getNativeBridge();
  if (!b?.pickUsbOtgArkFolder) {
    return { ok: false, error: 'USB-C OTG picker is only available in the Pocket PDA Android app.' };
  }
  return await callAndroidAsync<UsbOtgTreeResult>(
    (reqId) => b.pickUsbOtgArkFolder?.(reqId),
    60000
  );
}

export async function writeUsbOtgArkFile(
  filename: string,
  mimeType: string,
  content: string
): Promise<UsbOtgWriteResult> {
  const b = getNativeBridge();
  if (!b?.writeUsbOtgArkFile) {
    return { ok: false, error: 'USB-C OTG Ark writer is only available in the Pocket PDA Android app.' };
  }
  return await callAndroidAsync<UsbOtgWriteResult>(
    (reqId) => b.writeUsbOtgArkFile?.(reqId, filename, mimeType, content),
    45000
  );
}

export function openExhibitionDreamSettings(): boolean {
  const b = getNativeBridge();
  if (!b?.openExhibitionDreamSettings) return false;
  b.openExhibitionDreamSettings();
  return true;
}

export function openNfcSettings(): boolean {
  const b = getNativeBridge();
  if (!b?.openNfcSettings) return false;
  b.openNfcSettings();
  return true;
}

export function exitExhibitionDream(): boolean {
  if (typeof window === 'undefined') return false;
  const ex = window.ExhibitionBridge ?? (window.AndroidBridge as { exitExhibition?: () => void } | undefined);
  if (ex?.exitExhibition) {
    ex.exitExhibition();
    return true;
  }
  return false;
}

export function openMainFromExhibition(): boolean {
  if (typeof window === 'undefined') return false;
  const ex = window.ExhibitionBridge ?? (window.AndroidBridge as { openMainPocketPda?: () => void } | undefined);
  if (ex?.openMainPocketPda) {
    ex.openMainPocketPda();
    return true;
  }
  return false;
}
