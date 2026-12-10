import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ALL_MORSE_LETTERS,
  decodeProgressiveRatchet,
  encodeProgressiveRatchet,
  normalizeMod26,
  PROGRESSIVE_RATCHET_START,
  PROGRESSIVE_RATCHET_STEP,
  TRIAL1_CIPHERTEXT,
  TRIAL1_PLAINTEXT,
  TRIAL_INSCRIPTION_SLOTS,
  type TrilogyProgress,
} from '../src/components/palmFolioData';
import { MORSE_TABLE, REVERSE_MORSE_TABLE } from '../src/components/palmFolioAudio';
import { ALL_LIVE_SYNC_SLOTS, mergePalmFolioProgress } from '../src/lib/live-sync';

test('Palm Folio Trial 1: progressive ratchet encode/decode bijection, distinct E/Q mapping & mod-26 sign normalization', () => {
  assert.equal(TRIAL1_PLAINTEXT, 'SEEK LIGHT');
  assert.equal(PROGRESSIVE_RATCHET_START, 3);
  assert.equal(PROGRESSIVE_RATCHET_STEP, 1);
  assert.equal(TRIAL1_CIPHERTEXT, 'VIJQ SQPRE');
  assert.equal(encodeProgressiveRatchet(TRIAL1_PLAINTEXT), 'VIJQ SQPRE');
  assert.equal(decodeProgressiveRatchet('VIJQ SQPRE'), 'SEEK LIGHT');

  // Repeated E in SEEK -> distinct I and J; repeated Q in VIJQ SQPRE -> distinct K and I
  assert.notEqual(TRIAL1_CIPHERTEXT[1], TRIAL1_CIPHERTEXT[2]);
  assert.equal(TRIAL1_CIPHERTEXT[1], 'I');
  assert.equal(TRIAL1_CIPHERTEXT[2], 'J');
  assert.equal(decodeProgressiveRatchet('VIJQ SQPRE')[3], 'K');
  assert.equal(decodeProgressiveRatchet('VIJQ SQPRE')[6], 'I');

  // Negative JS % normalization guarantees zero sign desync for arbitrary offsets
  assert.equal(normalizeMod26(-3), 23);
  assert.equal(normalizeMod26(-29), 23);
  assert.equal(normalizeMod26(55), 3);

  const sample = 'THE QUICK BROWN FOX JUMPS OVER LAZY DOGS';
  for (const [start, step] of [
    [3, 1],
    [-3, -1],
    [-30, 5],
    [19, -7],
  ]) {
    const enc = encodeProgressiveRatchet(sample, start, step);
    const dec = decodeProgressiveRatchet(enc, start, step);
    assert.equal(dec, sample, `Bijection failed for start=${start}, step=${step}`);
  }

  // Zero-spoiler & positive shift normalization guardrails in Tool1CipherWheel
  const toolsSrc = readFileSync('src/components/PalmFolioTools.tsx', 'utf8');
  assert.ok(!toolsSrc.includes('liveDecoded'), 'Tool1CipherWheel must not auto-reveal decoded plaintext');
  assert.ok(toolsSrc.includes('(((PROGRESSIVE_RATCHET_START + pos * PROGRESSIVE_RATCHET_STEP) % 26) + 26) % 26'));
});

test('Palm Folio Batch 2B: 26-letter Morse bijection & Bilingual slot anchors match watchword lengths', () => {
  assert.equal(ALL_MORSE_LETTERS.length, 26);
  assert.equal(Object.keys(MORSE_TABLE).length, 26);
  assert.equal(Object.keys(REVERSE_MORSE_TABLE).length, 26);
  for (const ch of ALL_MORSE_LETTERS) {
    assert.equal(REVERSE_MORSE_TABLE[MORSE_TABLE[ch]], ch);
  }

  assert.deepEqual(TRIAL_INSCRIPTION_SLOTS[1], [4, 5]);
  assert.deepEqual(TRIAL_INSCRIPTION_SLOTS[2], [5, 6]);
  assert.deepEqual(TRIAL_INSCRIPTION_SLOTS[4], [4]);
  assert.deepEqual(TRIAL_INSCRIPTION_SLOTS[6], [5]);
  assert.deepEqual(TRIAL_INSCRIPTION_SLOTS[9], [5]);
});

test('Palm Folio Live Sync: first-class slot union merge is commutative, idempotent & never regresses solved trials', () => {
  assert.ok(ALL_LIVE_SYNC_SLOTS.includes('palm-folio'));

  const pixel: TrilogyProgress = {
    activeTrialId: 4,
    unlockedUpTo: 4,
    solvedTrials: { 1: true, 2: true, 3: true },
    unlockedSymbols: ['lantern', 'anchor', 'hourglass'],
    unlockedMorse: ['E', 'T', 'I', 'A', 'N', 'M', 'S', 'O'],
    updatedAt: 5000,
  };

  const sleepingPixelbook: TrilogyProgress = {
    activeTrialId: 1,
    unlockedUpTo: 2,
    solvedTrials: { 1: true },
    unlockedSymbols: ['lantern'],
    unlockedMorse: [],
    updatedAt: 9000, // Even if sleeping device wakes up with a newer timestamp!
  };

  // Zero regression: sleeping Pixelbook cannot erase Pixel's solved trials 2 & 3
  const fromPixelView = mergePalmFolioProgress(pixel, sleepingPixelbook);
  const fromLaptopView = mergePalmFolioProgress(sleepingPixelbook, pixel);

  assert.equal(fromLaptopView.changedLocal, true);
  assert.equal(fromPixelView.merged.solvedTrials[1], true);
  assert.equal(fromPixelView.merged.solvedTrials[2], true);
  assert.equal(fromPixelView.merged.solvedTrials[3], true);
  assert.equal(fromPixelView.merged.unlockedUpTo, 4);

  // Commutativity across disjoint solved trials
  const deviceA: TrilogyProgress = {
    activeTrialId: 2,
    unlockedUpTo: 3,
    solvedTrials: { 1: true, 2: true, 4: true },
    unlockedSymbols: ['lantern', 'anchor', 'scale'],
    unlockedMorse: ['E', 'T'],
    updatedAt: 4200,
  };
  const deviceB: TrilogyProgress = {
    activeTrialId: 6,
    unlockedUpTo: 6,
    solvedTrials: { 1: true, 3: true, 5: true },
    unlockedSymbols: ['lantern', 'hourglass', 'compass'],
    unlockedMorse: ['S', 'O'],
    updatedAt: 4200,
  };

  const ab = mergePalmFolioProgress(deviceA, deviceB);
  const ba = mergePalmFolioProgress(deviceB, deviceA);
  assert.deepEqual(ab.merged, ba.merged);
  assert.deepEqual(ab.merged.solvedTrials, { 1: true, 2: true, 3: true, 4: true, 5: true });
  assert.equal(ab.merged.unlockedUpTo, 6);
  assert.deepEqual(ab.merged.unlockedSymbols, ['lantern', 'anchor', 'hourglass', 'scale', 'compass']);

  // Idempotency
  const idem = mergePalmFolioProgress(ab.merged, ab.merged);
  assert.equal(idem.changedLocal, false);
  assert.deepEqual(idem.merged, ab.merged);
});
