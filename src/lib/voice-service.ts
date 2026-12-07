import { APP_LANG_LABELS, type AppLang } from './i18n';
import { callAndroidAsync } from './pda-db';

export type VoiceState = 'idle' | 'listening' | 'speaking';

export interface VoiceStatusSnapshot {
  state: VoiceState;
  source: string;
  transcript: string;
  error: string;
}

type Listener = (snap: VoiceStatusSnapshot) => void;

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript?: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const listeners = new Set<Listener>();
let snapshot: VoiceStatusSnapshot = { state: 'idle', source: '', transcript: '', error: '' };
let activeRecognition: SpeechRecognitionInstance | null = null;
let androidTtsHandlers = new Map<string, { onEnd?: () => void; onError?: (err: string) => void }>();
let speechGen = 0;

if (typeof window !== 'undefined') {
  window.__pocketTtsEvent = (utteranceId: string, status: 'start' | 'done' | 'error') => {
    if (status === 'start') return;
    const handler = androidTtsHandlers.get(utteranceId);
    if (!handler) return;
    androidTtsHandlers.delete(utteranceId);
    if (androidTtsHandlers.size === 0 && snapshot.state === 'speaking') {
      updateSnapshot({ state: 'idle' });
    }
    if (status === 'done') handler.onEnd?.();
    else handler.onError?.('Android text-to-speech could not speak this passage.');
  };
}

function updateSnapshot(patch: Partial<VoiceStatusSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach(fn => {
    try {
      fn(snapshot);
    } catch {}
  });
}

export function getVoiceSnapshot(): VoiceStatusSnapshot {
  return snapshot;
}

export function subscribeVoiceState(fn: Listener): () => void {
  listeners.add(fn);
  fn(snapshot);
  return () => {
    listeners.delete(fn);
  };
}

export function hasNativeAndroidTts(): boolean {
  try {
    return Boolean(window.AndroidBridge?.isTtsAvailable?.());
  } catch {
    return false;
  }
}

export function hasSpeechSynthesisSupport(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function hasSpeechEngine(): boolean {
  return hasNativeAndroidTts() || hasSpeechSynthesisSupport();
}

export function hasSpeechRecognition(): boolean {
  try {
    if (window.AndroidBridge?.isSpeechRecognitionAvailable?.()) return true;
  } catch {}
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

function normalizeLang(lang: string): string {
  return (lang || 'en-US').replace(/_/g, '-').trim();
}

function pickWebVoice(bcp47: string): SpeechSynthesisVoice | undefined {
  if (!hasSpeechSynthesisSupport()) return undefined;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return undefined;
  const target = normalizeLang(bcp47).toLowerCase();
  const prefix = target.split('-')[0];
  return (
    voices.find(v => normalizeLang(v.lang).toLowerCase() === target) ||
    voices.find(v => normalizeLang(v.lang).toLowerCase().startsWith(prefix))
  );
}

export function stopSpeaking(): void {
  speechGen += 1;
  androidTtsHandlers.clear();
  try {
    window.AndroidBridge?.stopSpeaking?.();
  } catch {}
  if (hasSpeechSynthesisSupport()) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
  if (snapshot.state === 'speaking') {
    updateSnapshot({ state: 'idle' });
  }
}

export function speakUtterance(options: {
  text: string;
  bcp47?: string;
  lang?: AppLang;
  rate?: number;
  pitch?: number;
  source?: string;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}): boolean {
  const clean = options.text.trim();
  if (!clean) {
    options.onEnd?.();
    return false;
  }
  const bcp47 = options.bcp47 || (options.lang ? APP_LANG_LABELS[options.lang].bcp47 : 'en-US');
  const rate = Math.max(0.5, Math.min(2.0, options.rate ?? 1));
  const pitch = Math.max(0.7, Math.min(1.4, options.pitch ?? 1));
  const source = options.source || 'app';

  stopSpeaking();
  const gen = ++speechGen;
  updateSnapshot({ state: 'speaking', source, error: '' });

  // Prefer native Android TTS when running inside PocketPDA APK
  if (hasNativeAndroidTts() && window.AndroidBridge?.speakText) {
    const uttId = `utt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    androidTtsHandlers.set(uttId, {
      onEnd: () => {
        if (gen !== speechGen) return;
        updateSnapshot({ state: 'idle' });
        options.onEnd?.();
      },
      onError: err => {
        if (gen !== speechGen) return;
        updateSnapshot({ state: 'idle', error: err });
        options.onError?.(err);
      },
    });
    try {
      const ok = window.AndroidBridge.speakText(uttId, clean, bcp47, rate);
      if (ok) return true;
      androidTtsHandlers.delete(uttId);
    } catch {
      androidTtsHandlers.delete(uttId);
    }
  }

  if (hasSpeechSynthesisSupport()) {
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = bcp47;
      utter.rate = rate;
      utter.pitch = pitch;
      const v = pickWebVoice(bcp47);
      if (v) utter.voice = v;
      utter.onend = () => {
        if (gen !== speechGen) return;
        updateSnapshot({ state: 'idle' });
        options.onEnd?.();
      };
      utter.onerror = ev => {
        if (gen !== speechGen) return;
        if (ev.error === 'interrupted' || ev.error === 'canceled') {
          updateSnapshot({ state: 'idle' });
          return;
        }
        updateSnapshot({ state: 'idle', error: 'Speech playback error.' });
        options.onError?.('Speech playback failed.');
      };
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      updateSnapshot({ state: 'idle' });
      options.onError?.('Speech synthesis is unavailable.');
      return false;
    }
  }

  updateSnapshot({ state: 'idle', error: 'No speech engine available on this device.' });
  options.onError?.('No speech engine is available in this browser or device.');
  return false;
}

export function speakWord(word: string, lang: AppLang = 'en', rate = 1): boolean {
  return speakUtterance({
    text: word,
    lang,
    rate,
    source: 'dictionary',
  });
}

export function stopListening(): void {
  try {
    window.AndroidBridge?.stopVoiceListen?.();
  } catch {}
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {}
    activeRecognition = null;
  }
  if (snapshot.state === 'listening') {
    updateSnapshot({ state: 'idle' });
  }
}

export function stopAllVoice(): void {
  stopSpeaking();
  stopListening();
  updateSnapshot({ state: 'idle' });
}

export async function startListening(lang: AppLang = 'en'): Promise<{ ok: boolean; transcript?: string; error?: string }> {
  stopAllVoice();
  const bcp47 = APP_LANG_LABELS[lang].bcp47;
  updateSnapshot({ state: 'listening', source: 'wednesday', transcript: '', error: '' });

  // Web Speech API (Chrome, Edge, Safari, Android WebView when supported)
  const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const RecCtor = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => SpeechRecognitionInstance) | undefined;

  if (RecCtor && !window.AndroidBridge?.isSpeechRecognitionAvailable?.()) {
    return new Promise(resolve => {
      try {
        const rec = new RecCtor();
        activeRecognition = rec;
        rec.lang = bcp47;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.continuous = false;
        let finalText = '';
        let resolved = false;

        const finish = (res: { ok: boolean; transcript?: string; error?: string }) => {
          if (resolved) return;
          resolved = true;
          activeRecognition = null;
          updateSnapshot({ state: 'idle', error: res.error || '' });
          resolve(res);
        };

        rec.onresult = ev => {
          let interim = '';
          for (let i = 0; i < ev.results.length; i++) {
            const r = ev.results[i];
            const txt = r[0]?.transcript || '';
            if (r.isFinal) finalText += `${txt} `;
            else interim += txt;
          }
          const combined = (finalText || interim).trim();
          updateSnapshot({ transcript: combined });
        };

        rec.onerror = ev => {
          const code = ev.error || 'unknown';
          if (code === 'aborted') {
            finish({ ok: false, error: 'Listening stopped.' });
            return;
          }
          const msg =
            code === 'not-allowed'
              ? 'Microphone permission was declined. You can type a command to Wednesday anytime.'
              : code === 'no-speech'
                ? 'I did not catch any speech. Tap the waveform or type your request.'
                : 'Speech recognition had trouble hearing. You can type your command below.';
          finish({ ok: false, error: msg });
        };

        rec.onend = () => {
          const clean = (finalText || snapshot.transcript).trim();
          if (clean) finish({ ok: true, transcript: clean });
          else finish({ ok: false, error: 'No speech captured.' });
        };

        rec.start();
      } catch {
        activeRecognition = null;
        updateSnapshot({ state: 'idle' });
        resolve({ ok: false, error: 'Voice input unavailable in this browser; type your command instead.' });
      }
    });
  }

  // Native Android SpeechRecognizer bridge
  if (window.AndroidBridge?.startVoiceListen) {
    try {
      const res = await callAndroidAsync<{ ok?: boolean; transcript?: string; error?: string }>(
        reqId => window.AndroidBridge?.startVoiceListen?.(reqId, bcp47),
        25000
      );
      updateSnapshot({ state: 'idle', transcript: res.transcript || '', error: res.error || '' });
      if (res.ok && res.transcript?.trim()) {
        return { ok: true, transcript: res.transcript.trim() };
      }
      return { ok: false, error: res.error || 'Could not capture voice input.' };
    } catch (e) {
      const msg = (e as Error).message || 'Voice input timed out.';
      updateSnapshot({ state: 'idle', error: msg });
      return { ok: false, error: msg };
    }
  }

  updateSnapshot({ state: 'idle', error: 'Voice listening is unavailable here; please type your command.' });
  return { ok: false, error: 'Voice listening is unavailable in this browser; please type your command.' };
}
