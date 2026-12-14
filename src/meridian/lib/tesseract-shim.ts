import { callAndroidAsync, isRunningInAndroidApp } from '../../lib/pda-db';

export interface Worker {
  recognize(input: HTMLCanvasElement | string): Promise<{ data: { text: string; confidence: number } }>;
  terminate(): Promise<void>;
}

export async function createWorker(
  _lang = 'eng',
  _oem = 1,
  opts?: { logger?: (m: { status: string; progress?: number }) => void },
): Promise<Worker> {
  opts?.logger?.({ status: 'loading offline OCR engine', progress: 0.4 });
  return {
    async recognize(input: HTMLCanvasElement | string) {
      opts?.logger?.({ status: 'recognizing text', progress: 0.65 });
      const dataUrl =
        typeof input === 'string'
          ? input
          : input.toDataURL('image/jpeg', 0.88);

      if (isRunningInAndroidApp() && window.AndroidBridge?.recognizePageImage) {
        const res = await callAndroidAsync<{ ok?: boolean; text?: string; error?: string }>(
          (reqId) => window.AndroidBridge?.recognizePageImage?.(reqId, dataUrl),
          45000,
        );
        if (res.ok && res.text) {
          opts?.logger?.({ status: 'done', progress: 1 });
          return { data: { text: res.text.trim(), confidence: 92 } };
        }
        throw new Error(res.error || 'Android on-device OCR could not detect text.');
      }

      opts?.logger?.({ status: 'done', progress: 1 });
      return {
        data: {
          text: 'Offline OCR runs via on-device ML Kit inside the Android APK. Type or edit extracted notes directly below.',
          confidence: 0,
        },
      };
    },
    async terminate() {},
  };
}
