import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DIRECT_TO_GOD_PRAYERS,
  LITURGY_OF_THE_HOURS,
  PRAYER_TEMPLATES,
} from '../src/lib/bible-prayer';
import {
  bitwiseCalc,
  complexOp,
  complexToPolar,
  convertUnit,
  evaluateMathExpression,
  formatAllBases,
  matrixDet,
  solveLinearSystem,
  solveTvm,
  toMixedFraction,
} from '../src/lib/calculator-engine';
import { normalizeForSpeech, preparePoemSpeechUnits } from '../src/lib/voice-service';
import {
  applyChessMove,
  createInitialChessState,
  generateLegalMoves,
  pickWednesdayMoveAsync,
  undoChessTurnPair,
} from '../src/lib/wednesday-chess';
import {
  appendDeskTurn,
  clearDeskThread,
  getDeskThreadState,
} from '../src/lib/wednesday-desk';
import { computeAlarmRequestCode, loadPdaStore } from '../src/lib/pda-db';
import {
  computePollenRings,
  degreesToCompass,
  hpaToInHg,
  metersToMiles,
} from '../src/lib/weather-service';
import { stripTrailingUnsolicitedQuestion } from '../src/lib/wednesday-formation';
import {
  HERMETIC_CHAPTERS,
  a1z26Decode,
  a1z26Encode,
  atbashCipher,
  caesarCipher,
  verifyCipherDecode,
  verifySealAttempt,
  loadHermeticProgress,
} from '../src/lib/wednesday-hermetic-game';
import {
  evaluateTeachItBackOffline,
  lemmatizeWord,
  scrubPdfBoilerplate,
} from '../src/lib/wednesday-offline-nlp';
import { POETRY_ANTHOLOGY, pickNextPoem } from '../src/lib/wednesday-poetry';
import {
  PLAYABLE_RACK_BANKS,
  canSpellFromRack,
  pickWednesdayRackWord,
  scoreWordOnRack,
  validateRackWordSubmission,
} from '../src/lib/wednesday-words';
import { WEDNESDAY_IDENTITY_LINE, runWednesdayCommand } from '../src/lib/wednesday';

test('Calculator engine v2.3.0 handles precision trig, fractions, complex, matrices, units, TVM, and programmer bases', () => {
  // Floating precision & trig in DEG / RAD
  assert.equal(evaluateMathExpression('0.1 + 0.2', { deg: true }).value, 0.3);
  assert.equal(evaluateMathExpression('sin(30)', { deg: true }).value, 0.5);
  assert.equal(Math.round((evaluateMathExpression('cos(pi)', { deg: false }).value ?? 0) * 1e9) / 1e9, -1);
  assert.equal(evaluateMathExpression('nCr(5, 2)', { deg: true }).value, 10);
  assert.equal(toMixedFraction(0.375), '3/8');
  assert.equal(toMixedFraction(2.5), '5/2');

  // Complex & Matrix & Linear system
  const mul = complexOp('mul', { re: 1, im: 2 }, { re: 3, im: -1 });
  assert.equal(mul.re, 5);
  assert.equal(mul.im, 5);
  assert.equal(complexToPolar({ re: 3, im: 4 }).r, 5);
  assert.equal(matrixDet([[4, 6], [3, 8]]), 14);
  const sol = solveLinearSystem([[2, 1], [1, -1]], [5, 1]);
  assert.ok(Math.abs(sol[0] - 2) < 1e-6 && Math.abs(sol[1] - 1) < 1e-6);

  // Units (Temperature + Metric)
  assert.equal(convertUnit('temperature', 100, '°C', '°F'), 212);
  assert.equal(Math.round(convertUnit('length', 1, 'km', 'm')), 1000);

  // Financial TVM (FV of $1000 at 1%/period for 12 periods with $0 PMT)
  const fv = solveTvm({ solveFor: 'FV', pv: -1000, pmt: 0, iyPct: 1, n: 12, fv: 0 });
  assert.ok(fv > 1126 && fv < 1127.5);

  // Programmer Bases & Bitwise
  const bases = formatAllBases(255, 8);
  assert.equal(bases.hex, 'FF');
  assert.equal(bases.bin, '1111 1111');
  assert.equal(bitwiseCalc('AND', 0b1010, 0b1100, 8), 0b1000);
});

test('Wednesday Thinking Parlor engines pass Chess rules, 7-Letter Word Rack, 24 Poetry Classics, and 7 Hermetic Seals', async () => {
  localStorage.clear();

  // 1. Chess engine (board row 0 = rank 8, row 6 = rank 2 -> e2=52, e4=36)
  const initChess = createInitialChessState();
  const openingMoves = generateLegalMoves(initChess);
  assert.equal(openingMoves.length, 20);
  const e4 = openingMoves.find(m => m.from === 52 && m.to === 36); // e2 -> e4
  assert.ok(e4);
  const afterE4 = applyChessMove(initChess, e4, false);
  assert.equal(afterE4.turn, 'b');
  assert.equal(afterE4.moveHistorySan[0], 'e4');
  const aiMove = await pickWednesdayMoveAsync(afterE4, 'steady');
  assert.ok(aiMove);
  const afterAi = applyChessMove(afterE4, aiMove, true);
  assert.equal(afterAi.turn, 'w');
  const undone = undoChessTurnPair(afterAi, 2);
  assert.equal(undone.moveHistorySan.length, 0);
  assert.equal(undone.turn, 'w');

  // 2. 7-Letter Word Rack
  assert.ok(PLAYABLE_RACK_BANKS.length >= 10);
  for (const bank of PLAYABLE_RACK_BANKS) {
    assert.equal(bank.letters.length, 7);
    for (const w of bank.playableWords) {
      assert.ok(canSpellFromRack(w, bank.letters), `${w} must be strictly spellable from ${bank.letters.join('')}`);
    }
  }
  const planets = PLAYABLE_RACK_BANKS[0];
  const valid = await validateRackWordSubmission(planets.playableWords[0], planets);
  assert.equal(valid.valid, true);
  assert.ok(valid.points >= scoreWordOnRack(planets.playableWords[0]));
  const aiWord = pickWednesdayRackWord(planets, [], 0);
  assert.ok(aiWord && aiWord.word.length <= 5, 'Turn 1 Wednesday gentleman pacing plays 4-5 letters');

  // 3. Poetry Parlor + Stanza Speech Normalization
  assert.equal(POETRY_ANTHOLOGY.length, 24);
  assert.equal(POETRY_ANTHOLOGY[0].id, 'donne-holy-sonnet-x');
  const spokenTitle = normalizeForSpeech("Death, be not proud (Holy Sonnet X) o'er vale");
  assert.match(spokenTitle, /Holy Sonnet Ten/i);
  assert.match(spokenTitle, /\bover\b/i);
  const units = preparePoemSpeechUnits(POETRY_ANTHOLOGY[0].title, POETRY_ANTHOLOGY[0].stanzas);
  assert.ok(units.length > POETRY_ANTHOLOGY[0].stanzas.length);
  assert.notEqual(pickNextPoem(POETRY_ANTHOLOGY[0].id).id, POETRY_ANTHOLOGY[0].id);

  // 4. The Palm Folio (7 Hermetic chapters + Classical Ciphers)
  assert.equal(HERMETIC_CHAPTERS.length, 7);
  assert.equal(caesarCipher('ABC', 3), 'DEF');
  assert.equal(atbashCipher('ABC'), 'ZYX');
  assert.equal(a1z26Decode(a1z26Encode('BALANCE')), 'BALANCE');

  let pState = loadHermeticProgress();
  for (const ch of HERMETIC_CHAPTERS) {
    assert.equal(verifyCipherDecode(ch, ch.decodedCipherWord), true);
    const res = verifySealAttempt(pState, ch.number, ch.canonicalSealKey);
    assert.equal(res.unlocked, true, `Chapter ${ch.number} canonical key ${ch.canonicalSealKey} must unlock`);
    pState = res.nextState;
  }
  assert.equal(pState.unlockedUpTo, 8);
});

test('Soul & Guardrail checks: zero saint invocation, zero trailing questions, zero fake slang, compound split, Turn-2 memory, Teach-It-Back, and NLP scrubber', async () => {
  localStorage.clear();

  // 1. Canonical W.E.D.N.E.S.D.A.Y. identity
  assert.ok(WEDNESDAY_IDENTITY_LINE.includes('W.E.D.N.E.S.D.A.Y.'));

  // 2. Direct-to-God posture across ALL prayer corpora (ZERO saint/angel invocation)
  const prayerTexts = [
    ...DIRECT_TO_GOD_PRAYERS.map(p => `${p.title} ${p.prayer}`),
    ...LITURGY_OF_THE_HOURS.map(h => `${h.label} ${h.opening} ${h.closingPrayer}`),
    ...PRAYER_TEMPLATES.map(t => `${t.title} ${t.christianPrayer}`),
  ];
  for (const text of prayerTexts) {
    assert.ok(
      !/\b(saint|st\.?|archangel|angel)\s+[A-Z][a-z]+.*(pray for us|intercede|defend us|grant us)/i.test(text),
      `Saint/angel invocation leaked in prayer: ${text.slice(0, 80)}`
    );
    assert.ok(!/st\.\s+michael/i.test(text));
  }

  // 3. Trailing unsolicited question stripper
  assert.equal(
    stripTrailingUnsolicitedQuestion('Take one calm breath first. Would you like me to draft a schedule?'),
    'Take one calm breath first.'
  );

  // 4. Compound prompt decoupling (Errand + Pastoral reflection) + zero fake slang + zero trailing ?
  const compound = await runWednesdayCommand(
    'Add task Finish chapter reading then also Ive been stressed and barely have time for God',
    { lang: 'en', books: [] }
  );
  assert.equal(compound.action?.type, 'store-updated', 'Compound request must still execute task creation');
  assert.ok(loadPdaStore().tasks.some(t => /Finish chapter reading/i.test(t.title)));
  assert.match(compound.text, /Desk Action Logged/i);
  assert.match(compound.text, /Added task|Christ|God|grace|balance/i);
  assert.ok(!compound.text.trim().endsWith('?'), 'Compound reply must not end with trailing question mark');
  assert.ok(!/\b(old chap|cheerio|jolly good|blimey|mon ami)\b/i.test(compound.text));

  // 5. Turn-2 follow-up analogy rotation via turnMeta + DeskThread persistence
  const t1 = await runWednesdayCommand('Explain orthodoxy simply with an everyday picture', { lang: 'en', books: [] });
  await appendDeskTurn('Explain orthodoxy simply with an everyday picture', t1);
  const t2 = await runWednesdayCommand('Explain it one more time differently', { lang: 'en', books: [] });
  await appendDeskTurn('Explain it one more time differently', t2);
  const threadAfter = getDeskThreadState();
  assert.ok(threadAfter.messages.some(m => (m.turnMeta?.usedAnalogyIds?.length ?? 0) > 0), 'DeskThread must record turnMeta.usedAnalogyIds');
  const a1 = t1.turnMeta?.usedAnalogyIds?.[0];
  const a2 = t2.turnMeta?.usedAnalogyIds?.[0];
  assert.ok(a1 && a2 && a1 !== a2, `Turn-2 follow-up should rotate analogy (${a1} -> ${a2})`);
  assert.ok(!t1.text.trim().endsWith('?') && !t2.text.trim().endsWith('?'));

  // 6. Offline PDF boilerplate scrubber & lemmatizer & Teach-It-Back rubric
  const scrubbed = scrubPdfBoilerplate(
    'JOURNAL OF ETHICS — PREPRINT\nPage 42\nReal moral reasoning builds durable virtue.\nJOURNAL OF ETHICS — PREPRINT\n[12] See also Smith, pp. 42-48; Ibid.'
  );
  assert.ok(!scrubbed.includes('Page 42'));
  assert.ok(!scrubbed.includes('JOURNAL OF ETHICS'));
  assert.ok(!scrubbed.includes('Ibid.'));
  assert.match(scrubbed, /Real moral reasoning builds durable virtue/);
  assert.ok(lemmatizeWord('studying').includes('study'));
  assert.ok(lemmatizeWord('running').includes('run'));

  const teachBack = evaluateTeachItBackOffline(
    'Justice in plain words means giving every neighbor honest fairness and repairing harm rather than winning a quick score.',
    'Ethics Seminar Ch. 1',
    'Justice builds fairness for neighbors, repairs harm, and serves communal dignity across every household.'
  );
  assert.ok(teachBack.affirmedPoints.length > 0);
  assert.ok(!teachBack.replyText.trim().endsWith('?'));

  clearDeskThread();
});

test('Utility-belt integrity v2.3.1: zero React.lazy across src/ and stamped dist/sw.js precache verification', () => {
  // 1. Zero-Sloth Static Source Scan across src/**/*.ts and src/**/*.tsx
  const srcRoot = path.resolve('src');
  const sourceFiles: string[] = [];
  const walkSrc = (dir: string) => {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      const st = fs.statSync(full);
      if (st.isDirectory()) walkSrc(full);
      else if (/\.(ts|tsx)$/.test(entry)) sourceFiles.push(full);
    }
  };
  walkSrc(srcRoot);
  assert.ok(sourceFiles.length >= 25, 'Expected full src/ tree scan');

  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!/\bReact\.lazy\s*\(/.test(content), `Found forbidden React.lazy in ${file}`);
    assert.ok(!/\blazy\s*\(\s*\(\)\s*=>\s*import\s*\(/.test(content), `Found deferred lazy() import in ${file}`);
  }

  // 2. Post-Build SW Precache Integrity Verification
  const distAssetsDir = path.resolve('dist/assets');
  const distSwPath = path.resolve('dist/sw.js');
  assert.ok(fs.existsSync(distAssetsDir), 'dist/assets directory must exist after npm run build');
  assert.ok(fs.existsSync(distSwPath), 'dist/sw.js must exist after npm run build');

  const swContent = fs.readFileSync(distSwPath, 'utf8');
  assert.match(swContent, /const CACHE_NAME\s*=\s*['"]pocket-pda-mark2-v8['"]/);
  const precacheMatch = swContent.match(/const PRECACHE_ASSETS\s*=\s*(\[[\s\S]*?\]);/);
  assert.ok(precacheMatch, 'dist/sw.js must declare stamped PRECACHE_ASSETS array');
  const precacheAssets = JSON.parse(precacheMatch[1]) as string[];

  const actualAssets = fs.readdirSync(distAssetsDir).filter(f => !f.endsWith('.map'));
  const indexJs = actualAssets.find(f => /^index-.*\.js$/.test(f));
  const indexCss = actualAssets.find(f => /^index-.*\.css$/.test(f));
  const pdfWorker = actualAssets.find(f => /^pdf\.worker.*\.mjs$/.test(f));

  assert.ok(indexJs, 'Expected bundled index-*.js in dist/assets/');
  assert.ok(indexCss, 'Expected bundled index-*.css in dist/assets/');
  assert.ok(pdfWorker, 'Expected dedicated off-thread pdf.worker*.mjs in dist/assets/');

  assert.ok(precacheAssets.includes(`/assets/${indexJs}`), `dist/sw.js must precache /assets/${indexJs}`);
  assert.ok(precacheAssets.includes(`/assets/${indexCss}`), `dist/sw.js must precache /assets/${indexCss}`);
  assert.ok(precacheAssets.includes(`/assets/${pdfWorker}`), `dist/sw.js must precache /assets/${pdfWorker}`);
  assert.ok(precacheAssets.includes('/'), 'dist/sw.js must precache /');
  assert.ok(precacheAssets.includes('/version.json'), 'dist/sw.js must precache /version.json');

  // Double-storage guard: zero /packs/ JSON entries in SW Cache Storage precache list
  assert.ok(
    !precacheAssets.some(entry => entry.startsWith('/packs/')),
    'dist/sw.js PRECACHE_ASSETS must exclude /packs/*.json to prevent iOS double storage'
  );
});

test('v2.4.0 Weather conversions, North America pollen fallback, deterministic alarm hashes, and wrangler.jsonc build config', () => {
  assert.equal(hpaToInHg(1013.25), 29.92);
  assert.equal(metersToMiles(16093.44), 10);
  assert.equal(degreesToCompass(0), 'N');
  assert.equal(degreesToCompass(225), 'SW');

  const naPollen = computePollenRings({
    lat: 35.0,
    date: new Date('2026-05-15T12:00:00Z'),
    tempF: 74,
    windMph: 11,
    humidityPct: 48,
    precipIn: 0,
    camsGrass: null,
    camsTree: null,
    camsWeed: null,
  });
  assert.equal(naPollen.badgeLabel, 'Weather-Adjusted Seasonal Index');
  assert.equal(naPollen.rings.length, 3);
  assert.deepEqual(naPollen.rings.map(r => r.kind), ['grass', 'tree', 'weed']);
  for (const ring of naPollen.rings) {
    assert.ok(ring.score >= 0 && ring.score <= 100);
    assert.ok(['Low', 'Moderate', 'High', 'Very High'].includes(ring.level));
  }

  // Deterministic native alarm requestCode partitioning
  const prayerFajr = computeAlarmRequestCode('prayer-fajr');
  const prayerIsha = computeAlarmRequestCode('prayer-isha');
  assert.ok(prayerFajr >= 1000 && prayerFajr <= 1099);
  assert.ok(prayerIsha >= 1000 && prayerIsha <= 1099);
  assert.notEqual(prayerFajr, prayerIsha);

  const taskCodeA = computeAlarmRequestCode('task-chapter-4');
  const taskCodeB = computeAlarmRequestCode('task-chapter-4');
  const reminderCode = computeAlarmRequestCode('rem-advisor-meeting');
  assert.equal(taskCodeA, taskCodeB);
  assert.ok(taskCodeA >= 2000 && taskCodeA <= 999999);
  assert.ok(reminderCode >= 2000 && reminderCode <= 999999);

  // Cloudflare Workers auto-build config in wrangler.jsonc
  const wranglerRaw = fs.readFileSync(path.resolve('wrangler.jsonc'), 'utf8');
  const wranglerConfig = JSON.parse(wranglerRaw) as {
    build?: { command?: string };
    assets?: { directory?: string };
  };
  assert.equal(wranglerConfig.build?.command, 'npm run build');
  assert.equal(wranglerConfig.assets?.directory, './dist');
});
