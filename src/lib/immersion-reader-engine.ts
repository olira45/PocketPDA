// src/lib/immersion-reader-engine.ts — Mark VI Colossal v6.1.6 (Domain II)
// E-Ink Paper Modality, Pre-Speech NLP Normalizer, PDF Hyphen/Header Cleaner & Cross-Wing Whispersync

import type React from 'react';

export type DisplayInkMode = 'OBSIDIAN_OLED' | 'WARM_PARCHMENT' | 'E_INK_PAPER';
export type Kaleido3HighlightColor = 'YELLOW_PASTEL' | 'CYAN_PASTEL' | 'ROSE_PASTEL' | 'MINT_PASTEL';

export interface WhispersyncAudioBookmark {
  readonly documentId: string;
  readonly documentTitle: string;
  readonly sentenceIndex: number;
  readonly totalSentences: number;
  readonly characterOffset: number;
  readonly activeSentencePreview: string;
  readonly updatedAtIso: string;
  readonly sourceWing: 'READER_EINK' | 'PHONE_PDA' | 'AUDI_Q5_CAR_DESK' | 'WEB_DOCK';
}

const CUSTOM_PRONUNCIATION_ALIASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bMatt\.?\s*(\d+):(\d+)\b/gi, 'Matthew chapter $1, verse $2'],
  [/\b1\s*Cor\.?\s*(\d+):(\d+)\b/gi, 'First Corinthians chapter $1, verse $2'],
  [/\b2\s*Cor\.?\s*(\d+):(\d+)\b/gi, 'Second Corinthians chapter $1, verse $2'],
  [/\bProv\.?\s*(\d+):(\d+)\b/gi, 'Proverbs chapter $1, verse $2'],
  [/\bGen\.?\s*(\d+):(\d+)\b/gi, 'Genesis chapter $1, verse $2'],
  [/\bRev\.?\s*(\d+):(\d+)\b/gi, 'Revelation chapter $1, verse $2'],
  [/\bMark\s+VI\b/g, 'Mark 6'],
  [/\bMark\s+IV\b/g, 'Mark 4'],
  [/\bMark\s+V\b/g, 'Mark 5'],
  [/\b0x([0-9A-Fa-f]+)\b/g, 'hex $1'],
  [/\bEA888\b/gi, 'E A triple-eight'],
  [/\bMED17\b/gi, 'M E D seventeen'],
  [/\bZF\s*8HP\b/gi, 'Z F eight H P'],
  [/\bSecOC\b/gi, 'Sec O C'],
  [/\bUDS\b/g, 'U D S'],
  [/\bMelchizedek\b/gi, 'Mel-kiz-eh-dek'],
  [/\bprautēs\b/gi, 'prah-oo-tace'],
  [/\boikonomos\b/gi, 'oy-koh-noh-mos']
];

export function normalizeTextForBaritoneSpeech(rawSentence: string): string {
  let text = rawSentence.trim();
  for (const [pattern, replacement] of CUSTOM_PRONUNCIATION_ALIASES) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(/\b(has|have|had|already)\s+read\b/gi, '$1 red');
  text = text.replace(/\blead\s+(acid|weight|pipe|solder|shielding)\b/gi, 'led $1');
  return text;
}

export interface PdfTextLineItem {
  readonly text: string;
  readonly yNormalized: number;
}

export function cleanPdfPageForImmersionAudio(lines: readonly PdfTextLineItem[]): string {
  const bodyLines = lines
    .filter((line) => line.yNormalized >= 0.10 && line.yNormalized <= 0.90)
    .map((line) => line.text.trim())
    .filter(Boolean);

  const joined = bodyLines.join('\n');
  return joined.replace(/([a-zA-Z])-\s*\n\s*([a-zA-Z])/g, '$1$2').replace(/\s+/g, ' ').trim();
}

export interface ImmersionSentenceToken {
  readonly index: number;
  readonly rawText: string;
  readonly normalizedSpokenText: string;
  readonly startCharOffset: number;
  readonly endCharOffset: number;
}

export function tokenizePassageForImmersion(cleanPassage: string): readonly ImmersionSentenceToken[] {
  const regex = /[^.!?]+[.!?]+|\S+$/g;
  const tokens: ImmersionSentenceToken[] = [];
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(cleanPassage)) !== null) {
    const raw = match[0].trim();
    if (!raw) continue;
    tokens.push({
      index: idx++,
      rawText: raw,
      normalizedSpokenText: normalizeTextForBaritoneSpeech(raw),
      startCharOffset: match.index,
      endCharOffset: match.index + match[0].length
    });
  }
  return tokens;
}

const WHISPERSYNC_KEY = 'pocket-pda-whispersync-bookmarks-v615';

export class CrossWingWhispersyncStore {
  public saveBookmark(bookmark: WhispersyncAudioBookmark): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const map = this.loadAllMap();
      map[bookmark.documentId] = bookmark;
      window.localStorage.setItem(WHISPERSYNC_KEY, JSON.stringify(map));
    } catch {
      // Ignore quota errors
    }
  }

  public getBookmark(documentId: string): WhispersyncAudioBookmark | null {
    const map = this.loadAllMap();
    return map[documentId] ?? null;
  }

  private loadAllMap(): Record<string, WhispersyncAudioBookmark> {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    try {
      const raw = window.localStorage.getItem(WHISPERSYNC_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
}

export const whispersyncStore = new CrossWingWhispersyncStore();

export function getEInkPaperSurfaceStyles(mode: DisplayInkMode): React.CSSProperties {
  if (mode === 'E_INK_PAPER') {
    return {
      backgroundColor: '#FFFFFF',
      color: '#000000',
      border: '2px solid #000000',
      boxShadow: 'none',
      backdropFilter: 'none',
      transition: 'none',
      animation: 'none'
    };
  }
  if (mode === 'WARM_PARCHMENT') {
    return {
      backgroundColor: '#F5F0E6',
      color: '#1C1917',
      border: '1.5px solid #B45309',
      boxShadow: '0 8px 24px rgba(0,0,0,0.18)'
    };
  }
  return {
    backgroundColor: '#090D16',
    color: '#F4F4F5',
    border: '1.5px solid rgba(245, 158, 11, 0.5)',
    boxShadow: '0 16px 40px rgba(0,0,0,0.75)'
  };
}
