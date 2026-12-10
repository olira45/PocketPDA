import { callAndroidAsync } from './pda-db';
import { GEMINI_MODELS } from './study-helper';

export interface Point2D {
  x: number;
  y: number;
}

export type CalibrationPresetId = 'quarter' | 'id_card_w' | 'id_card_h' | 'inch_tick' | 'custom';

export interface CalibrationPreset {
  id: CalibrationPresetId;
  label: string;
  mm: number;
  inches: number;
  note: string;
}

export const CALIBRATION_PRESETS: Record<CalibrationPresetId, CalibrationPreset> = {
  quarter: { id: 'quarter', label: 'US Quarter (24.26 mm)', mm: 24.26, inches: 0.955, note: 'Standard US 25c coin diameter' },
  id_card_w: { id: 'id_card_w', label: 'ID / Credit Card Width (85.60 mm)', mm: 85.6, inches: 3.37, note: 'ISO/IEC 7810 ID-1 width' },
  id_card_h: { id: 'id_card_h', label: 'ID / Credit Card Height (53.98 mm)', mm: 53.98, inches: 2.125, note: 'ISO/IEC 7810 ID-1 height' },
  inch_tick: { id: 'inch_tick', label: '1 Inch Ruler Mark (25.40 mm)', mm: 25.4, inches: 1.0, note: 'Exact 1.000 in segment' },
  custom: { id: 'custom', label: 'Custom Reference Length', mm: 50.0, inches: 1.9685, note: 'Enter known size in mm' },
};

export interface CalibratedMeasurement {
  refPixels: number;
  targetPixels: number;
  pxPerMm: number;
  mmPerPx: number;
  lengthMm: number;
  diameterMm: number;
  radiusMm: number;
  circumferenceMm: number;
  areaMm2: number;
  lengthIn: number;
  diameterIn: number;
  toleranceBandMm: number;
}

export function pixelDistance(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function computeCalibratedMeasurement(params: {
  refA: Point2D;
  refB: Point2D;
  refLengthMm: number;
  targetA: Point2D;
  targetB: Point2D;
  targetMode: 'line' | 'circle';
}): CalibratedMeasurement {
  const refPixels = Math.max(1e-6, pixelDistance(params.refA, params.refB));
  const refLengthMm = Math.max(0.1, Number(params.refLengthMm) || 24.26);
  const pxPerMm = refPixels / refLengthMm;
  const mmPerPx = refLengthMm / refPixels;
  const targetPixels = pixelDistance(params.targetA, params.targetB);
  const measuredMm = targetPixels * mmPerPx;
  const radiusMm = measuredMm / 2;
  const circumferenceMm = Math.PI * measuredMm;
  const areaMm2 = params.targetMode === 'circle' ? Math.PI * radiusMm * radiusMm : measuredMm * measuredMm;
  const toleranceBandMm = Number(Math.max(0.05, mmPerPx * 1.5 + measuredMm * 0.005).toFixed(2));

  return {
    refPixels: Number(refPixels.toFixed(2)),
    targetPixels: Number(targetPixels.toFixed(2)),
    pxPerMm: Number(pxPerMm.toFixed(4)),
    mmPerPx: Number(mmPerPx.toFixed(4)),
    lengthMm: Number(measuredMm.toFixed(2)),
    diameterMm: Number(measuredMm.toFixed(2)),
    radiusMm: Number(radiusMm.toFixed(2)),
    circumferenceMm: Number(circumferenceMm.toFixed(2)),
    areaMm2: Number(areaMm2.toFixed(2)),
    lengthIn: Number((measuredMm / 25.4).toFixed(3)),
    diameterIn: Number((measuredMm / 25.4).toFixed(3)),
    toleranceBandMm,
  };
}

export interface ParsedScanExtraction {
  numbers: number[];
  labeledRows: Array<{ label: string; value: string }>;
  summary: string;
}

export function parseNumbersFromScannedText(raw: string): ParsedScanExtraction {
  const clean = (raw || '').trim();
  const numMatches = clean.match(/-?\d+(?:\.\d+)?/g) || [];
  const numbers = numMatches.map(Number).filter(n => Number.isFinite(n)).slice(0, 60);
  const labeledRows: Array<{ label: string; value: string }> = [];
  for (const line of clean.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const colon = t.match(/^([^:|]{1,42})[:|]\s*(.+)$/);
    if (colon) labeledRows.push({ label: colon[1].trim(), value: colon[2].trim() });
  }
  const summary =
    numbers.length > 0
      ? `Found ${numbers.length} number(s): ${numbers.slice(0, 8).join(', ')}${numbers.length > 8 ? '…' : ''}`
      : clean
        ? 'Extracted text notes.'
        : 'No text or numbers parsed yet.';
  return { numbers, labeledRows, summary };
}

export async function downscaleImageFileToJpeg(file: File, maxDim = 1280): Promise<{ dataUrl: string; base64: string }> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.readAsDataURL(file);
  });
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    const base64 = rawUrl.includes(',') ? rawUrl.split(',')[1] : rawUrl;
    return { dataUrl: rawUrl, base64 };
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawUrl, base64: rawUrl.includes(',') ? rawUrl.split(',')[1] : rawUrl });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      resolve({ dataUrl, base64: dataUrl.split(',')[1] || '' });
    };
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = rawUrl;
  });
}

export interface PhotoScanResult {
  ok: boolean;
  usedAi: boolean;
  modeLabel: string;
  extractedText: string;
  parsed: ParsedScanExtraction;
  error?: string;
}

export async function scanPhotoImage(params: {
  base64: string;
  mimeType?: string;
  focus?: 'numbers-table' | 'study-notes';
  apiKey?: string;
  localOnly?: boolean;
  online?: boolean;
}): Promise<PhotoScanResult> {
  const canUseGemini = Boolean(
    params.apiKey?.trim() &&
      !params.localOnly &&
      (typeof params.online === 'boolean' ? params.online : typeof navigator === 'undefined' || navigator.onLine !== false)
  );
  if (canUseGemini && params.base64) {
    const prompt =
      params.focus === 'study-notes'
        ? 'Extract all readable text, headings, formulas, and key numbers from this study photo cleanly in plain text. No filler.'
        : 'Extract all numbers, measurements, labels, and table rows from this image cleanly as "Label: Value" or tabular lines. Include units if visible. No filler.';
    let lastErr = 'Gemini vision request failed.';
    for (const model of GEMINI_MODELS) {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 18000);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': params.apiKey!.trim() },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: params.mimeType || 'image/jpeg', data: params.base64 } }] }],
            }),
            signal: ctrl.signal,
          }
        );
        const data = (await res.json().catch(() => ({}))) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          error?: { message?: string };
        };
        if (res.ok) {
          const out = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
          if (out) {
            return { ok: true, usedAi: true, modeLabel: `Gemini Vision (${model})`, extractedText: out, parsed: parseNumbersFromScannedText(out) };
          }
        }
        lastErr = data.error?.message || `HTTP ${res.status}`;
        if (res.status === 401 || res.status === 403) break;
      } catch (e) {
        lastErr = (e as Error).message || 'Network error';
      } finally {
        window.clearTimeout(timer);
      }
    }
    const bridge = typeof window !== 'undefined' ? window.AndroidBridge : undefined;
    if (params.base64 && typeof bridge?.recognizePageImage === 'function') {
      try {
        const ocr = await callAndroidAsync<{ ok?: boolean; text?: string; error?: string }>(
          reqId => bridge.recognizePageImage!(reqId, params.base64),
          25000
        );
        const text = (ocr?.text || '').trim();
        if (ocr?.ok && text) {
          return {
            ok: true,
            usedAi: false,
            modeLabel: 'On-Device ML Kit OCR (Offline Fallback)',
            extractedText: text,
            parsed: parseNumbersFromScannedText(text),
          };
        }
      } catch {}
    }
    return {
      ok: false,
      usedAi: false,
      modeLabel: 'Offline Quick Assist',
      extractedText: '',
      parsed: parseNumbersFromScannedText(''),
      error: `Vision fallback (${lastErr}) — use Offline Quick Entry or visual calipers.`,
    };
  }
  const bridge = typeof window !== 'undefined' ? window.AndroidBridge : undefined;
  if (params.base64 && typeof bridge?.recognizePageImage === 'function') {
    try {
      const ocr = await callAndroidAsync<{ ok?: boolean; text?: string; error?: string }>(
        reqId => bridge.recognizePageImage!(reqId, params.base64),
        25000
      );
      const text = (ocr?.text || '').trim();
      if (ocr?.ok && text) {
        return {
          ok: true,
          usedAi: false,
          modeLabel: params.localOnly ? 'On-Device ML Kit OCR (Local-Only)' : 'On-Device ML Kit OCR (Offline)',
          extractedText: text,
          parsed: parseNumbersFromScannedText(text),
        };
      }
      if (ocr?.ok) {
        return {
          ok: true,
          usedAi: false,
          modeLabel: 'On-Device ML Kit OCR (No text found)',
          extractedText: '',
          parsed: parseNumbersFromScannedText(''),
          error: 'On-device OCR scanned the photo cleanly, but found no readable text. Type notes or numbers below.',
        };
      }
      if (ocr?.error) {
        return {
          ok: false,
          usedAi: false,
          modeLabel: 'On-Device ML Kit OCR',
          extractedText: '',
          parsed: parseNumbersFromScannedText(''),
          error: ocr.error,
        };
      }
    } catch (e) {
      return {
        ok: false,
        usedAi: false,
        modeLabel: 'On-Device ML Kit OCR',
        extractedText: '',
        parsed: parseNumbersFromScannedText(''),
        error: (e as Error).message || 'On-device OCR did not complete.',
      };
    }
  }
  return {
    ok: true,
    usedAi: false,
    modeLabel: params.localOnly ? 'Local-Only Quick Assist' : 'Offline Quick Assist',
    extractedText: '',
    parsed: parseNumbersFromScannedText(''),
  };
}
