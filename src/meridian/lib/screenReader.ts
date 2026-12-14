import {isSpeechSynthesisSupported, sanitizeForSpeech, stopSpeaking} from './voiceEngine';

export interface ScreenReadState {
  status: 'idle' | 'reading' | 'paused';
  chunkIndex: number;
  totalChunks: number;
  currentText: string;
  sourceTitle: string;
}

type ScreenReadListener = (state: ScreenReadState) => void;

let currentChunks: string[] = [];
let currentIndex = 0;
let currentStatus: 'idle' | 'reading' | 'paused' = 'idle';
let currentTitle = '';
let sessionToken = 0;
const listeners = new Set<ScreenReadListener>();

function emit() {
  const snapshot: ScreenReadState = {
    status: currentStatus,
    chunkIndex: currentIndex,
    totalChunks: currentChunks.length,
    currentText: currentChunks[currentIndex] || '',
    sourceTitle: currentTitle,
  };
  listeners.forEach((fn) => fn(snapshot));
}

export function subscribeScreenReader(fn: ScreenReadListener): () => void {
  listeners.add(fn);
  emit();
  return () => {
    listeners.delete(fn);
  };
}

function splitIntoSpeechChunks(raw: string, maxLen = 230): string[] {
  const clean = sanitizeForSpeech(raw);
  if (!clean) return [];

  const sentences = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      const words = sentence.split(/\s+/);
      let part = '';
      for (const w of words) {
        if ((part + ' ' + w).trim().length > maxLen) {
          if (part) chunks.push(part.trim());
          part = w;
        } else {
          part = (part + ' ' + w).trim();
        }
      }
      if (part) chunks.push(part.trim());
    } else if ((buffer + ' ' + sentence).trim().length > maxLen) {
      if (buffer) chunks.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer = (buffer + ' ' + sentence).trim();
    }
  }
  if (buffer) chunks.push(buffer.trim());
  return chunks;
}

function pickLocalVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const langPrefix = (navigator.language || 'en').slice(0, 2).toLowerCase();
  return (
    voices.find((v) => v.localService && v.lang.toLowerCase().startsWith(langPrefix)) ||
    voices.find((v) => v.localService) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
    voices[0]
  );
}

function speakCurrentChunk(token: number) {
  if (token !== sessionToken || currentStatus !== 'reading') return;
  if (currentIndex >= currentChunks.length) {
    currentStatus = 'idle';
    currentIndex = 0;
    currentChunks = [];
    emit();
    return;
  }

  emit();
  try {
    const utt = new SpeechSynthesisUtterance(currentChunks[currentIndex]);
    const voice = pickLocalVoice();
    if (voice) utt.voice = voice;
    utt.lang = voice?.lang || navigator.language || 'en-US';
    utt.rate = 1.02;
    utt.onend = () => {
      if (token !== sessionToken || currentStatus !== 'reading') return;
      currentIndex += 1;
      speakCurrentChunk(token);
    };
    utt.onerror = () => {
      if (token !== sessionToken) return;
      currentStatus = 'idle';
      emit();
    };
    window.speechSynthesis.speak(utt);
  } catch {
    currentStatus = 'idle';
    emit();
  }
}

/**
 * Extracts all human-readable content currently displayed inside the active OS screen,
 * prioritizing open documents or note editors when visible.
 */
export function extractVisibleScreenText(): {title: string; text: string} {
  if (typeof document === 'undefined') return {title: 'Display', text: ''};

  // Highest priority: Full-screen Universal Document Reader overlay (PDF, EPUB, Word, Excel, Slides, etc.)
  const fullReaderEl = document.querySelector<HTMLElement>('[data-reader-fulltext]');
  if (fullReaderEl) {
    const fullText = fullReaderEl.getAttribute('data-reader-fulltext')?.trim();
    const docTitle = fullReaderEl.getAttribute('data-reader-title')?.trim() || 'Open Document';
    if (fullText) {
      return {title: docTitle, text: fullText};
    }
  }

  const container =
    document.querySelector<HTMLElement>('[data-meridian-screen="true"]') || document.body;

  // If a full document viewer or active note textarea is open, read it cleanly
  const readerPane = container.querySelector<HTMLElement>('[data-reader-content="true"]');
  if (readerPane) {
    const titleEl = container.querySelector<HTMLElement>('h1, h2, h3');
    const txt = readerPane.innerText?.trim();
    if (txt) {
      return {
        title: titleEl?.innerText?.trim() || 'Open Document',
        text: txt,
      };
    }
  }

  const pieces: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (val: string) => {
    const trimmed = val.replace(/\s+/g, ' ').trim();
    if (trimmed.length < 2) return;
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    pieces.push(trimmed);
  };

  // Capture active note/document textareas if present
  const textareas = container.querySelectorAll<HTMLTextAreaElement>('textarea');
  textareas.forEach((ta) => {
    if (ta.offsetParent !== null && ta.value.trim()) {
      pushUnique(ta.value.trim());
    }
  });

  // Walk visible semantic text elements inside the main viewport
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName.toLowerCase();
      if (['script', 'style', 'noscript', 'svg', 'path', 'canvas', 'option'].includes(tag)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (parent.closest('[aria-hidden="true"]')) {
        return NodeFilter.FILTER_REJECT;
      }
      // Skip tiny icon-only buttons or nav controls, keep button labels inside Live Tiles
      const style = window.getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return NodeFilter.FILTER_REJECT;
      }
      const val = (node.nodeValue || '').trim();
      if (!val || val.length < 2) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let n: Node | null = walker.nextNode();
  while (n) {
    if (n.nodeValue) pushUnique(n.nodeValue);
    n = walker.nextNode();
  }

  const heading = container.querySelector<HTMLElement>('h1, h2');
  return {
    title: heading?.innerText?.trim() || 'Current Display',
    text: pieces.join('. '),
  };
}

export function startReadingTextAloud(title: string, text: string): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const chunks = splitIntoSpeechChunks(text);
  if (!chunks.length) return false;

  stopSpeaking();
  sessionToken += 1;
  currentChunks = chunks;
  currentIndex = 0;
  currentTitle = title;
  currentStatus = 'reading';
  speakCurrentChunk(sessionToken);
  return true;
}

export function startReadingCurrentScreen(fallbackTitle?: string): {
  started: boolean;
  title: string;
  chunkCount: number;
} {
  const {title, text} = extractVisibleScreenText();
  const resolvedTitle = fallbackTitle || title;
  const ok = startReadingTextAloud(resolvedTitle, text);
  return {
    started: ok,
    title: resolvedTitle,
    chunkCount: currentChunks.length,
  };
}

export function pauseScreenReading(): void {
  if (currentStatus !== 'reading') return;
  currentStatus = 'paused';
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
  emit();
}

export function resumeScreenReading(): void {
  if (currentStatus !== 'paused' || !currentChunks.length) return;
  currentStatus = 'reading';
  sessionToken += 1;
  speakCurrentChunk(sessionToken);
}

export function skipScreenReading(delta: number): void {
  if (!currentChunks.length) return;
  const next = Math.max(0, Math.min(currentChunks.length - 1, currentIndex + delta));
  currentIndex = next;
  if (currentStatus === 'reading') {
    stopSpeaking();
    sessionToken += 1;
    speakCurrentChunk(sessionToken);
  } else {
    emit();
  }
}

export function stopScreenReading(): void {
  sessionToken += 1;
  currentStatus = 'idle';
  currentChunks = [];
  currentIndex = 0;
  stopSpeaking();
  emit();
}
