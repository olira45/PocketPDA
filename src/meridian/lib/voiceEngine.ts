// 100% Local / On-Device Web Speech Synthesis & Speech Recognition Engine (Zero AI / Zero Cloud)

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function sanitizeForSpeech(text: string): string {
  return text
    .replace(/[·•|]/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/([a-z0-9])\.(txt|md|pdf|docx|xlsx|epub|json|ics|vcf|csv)\b/gi, '$1 $2')
    .trim();
}

function pickLocalVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const langPrefix = (navigator.language || 'en').slice(0, 2).toLowerCase();
  const localMatch = voices.find(
    (v) => v.localService && v.lang.toLowerCase().startsWith(langPrefix),
  );
  if (localMatch) return localMatch;

  const anyLocal = voices.find((v) => v.localService);
  if (anyLocal) return anyLocal;

  const langMatch = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
  return langMatch || voices[0];
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel quirks
  }
}

export function speakText(
  rawText: string,
  options?: {
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
  },
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const text = sanitizeForSpeech(rawText);
  if (!text) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickLocalVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || navigator.language || 'en-US';
    utterance.rate = options?.rate ?? 1.03;
    utterance.pitch = options?.pitch ?? 1.0;
    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options?.onEnd?.();
    return false;
  }
}

export interface VoiceListenerHandle {
  stop: () => void;
  abort: () => void;
}

export interface VoiceListenOptions {
  continuous?: boolean;
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function startVoiceListening(options: VoiceListenOptions): VoiceListenerHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError?.(
      'Voice recognition is not exposed by this browser. Try Chrome, Edge, or Safari, or type your command.',
    );
    return null;
  }

  let recognition: SpeechRecognitionLike;
  try {
    recognition = new Ctor();
  } catch {
    options.onError?.('Could not initialize the device speech recognizer.');
    return null;
  }

  recognition.lang = navigator.language || 'en-US';
  recognition.continuous = Boolean(options.continuous);
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let manualStopped = false;
  let emittedFinal = false;

  recognition.onstart = () => {
    options.onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = '';
    let finalText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res[0]?.transcript ?? '';
      if (res.isFinal) {
        finalText += text;
      } else {
        interim += text;
      }
    }

    if (interim.trim()) {
      options.onInterim?.(interim.trim());
    }

    if (finalText.trim()) {
      emittedFinal = true;
      options.onFinal(finalText.trim());
    }
  };

  recognition.onerror = (event) => {
    if (manualStopped || event.error === 'aborted') return;
    if (event.error === 'no-speech') {
      if (!options.continuous) {
        options.onError?.('No speech detected. Tap the microphone and speak clearly.');
      }
      return;
    }
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      options.onError?.('Microphone permission was denied. Allow mic access to speak to Steward.');
      return;
    }
    if (event.error === 'network') {
      options.onError?.(
        'Your browser speech engine requires an on-device language pack when offline. Install offline speech in OS settings or type commands directly.',
      );
      return;
    }
    options.onError?.(`Speech recognition error: ${event.error}`);
  };

  recognition.onend = () => {
    if (!manualStopped && !emittedFinal && !options.continuous) {
      options.onEnd?.();
      return;
    }
    options.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    options.onError?.('Could not start microphone listening.');
    return null;
  }

  return {
    stop: () => {
      manualStopped = true;
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
    abort: () => {
      manualStopped = true;
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    },
  };
}

/**
 * Extracts a command after a wake phrase like "Hey Steward ..." or "Steward ..."
 * Returns null if the utterance does not contain a wake word.
 */
export function extractWakeCommand(transcript: string): string | null {
  const match = transcript.match(
    /\b(?:hey\s+steward|ok\s+steward|okay\s+steward|steward|hey\s+assistant|hey\s+meridian|meridian)\b[\s,.:!?-]*(.*)$/i,
  );
  if (!match) return null;
  return (match[1] || '').trim();
}
