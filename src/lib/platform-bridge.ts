import type { AndroidBridgeApi, PdaReminder } from './pda-db';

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
