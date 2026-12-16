// src/components/AlexandriaStudioModal.tsx — Mark VII.3
// Unified 2-Wing Alexandria 20-Pillar Studio + E-Ink Immersion Reader

import React, { useState } from 'react';
import {
  ALEXANDRIA_20_PILLARS_REGISTRY,
  ALEXANDRIA_CORE_LEXICAL_VAULT,
  FLORILEGIUM_EIGHT_VIRTUES_VAULT,
  OFFLINE_GAZETTEER_CORE,
  STYLE_GUIDE_COMPARATOR_TABLE,
  type AlexandriaPillarMeta,
  type FlorilegiumVirtue,
  calculateOfflineLunarEphemeris,
  extractGlossaryTermsFromText,
  runKwicConcordanceSearch
} from '../lib/alexandria-20-pillars';
import {
  type DisplayInkMode,
  getEInkPaperSurfaceStyles,
  tokenizePassageForImmersion,
  whispersyncStore
} from '../lib/immersion-reader-engine';
import { speakUtterance } from '../lib/voice-service';
import { triggerDoorKnockHapticAndSpring } from '../lib/door-physics-asmr';

export interface AlexandriaStudioModalProps {
  readonly onClose?: () => void;
  readonly onLaunchTool?: (tool: 'dictionary' | 'bible' | 'learning' | 'office') => void;
}

export const AlexandriaStudioModal: React.FC<AlexandriaStudioModalProps> = ({ onClose, onLaunchTool }) => {
  const [activeTab, setActiveTab] = useState<'ALEXANDRIA_20' | 'EINK_IMMERSION'>('ALEXANDRIA_20');
  const [inkMode, setInkMode] = useState<DisplayInkMode>('OBSIDIAN_OLED');
  const [selectedHeadword, setSelectedHeadword] = useState<string>('prudence');
  const [selectedVirtue, setSelectedVirtue] = useState<FlorilegiumVirtue>('FORTITUDE');
  const [kwicQuery, setKwicQuery] = useState<string>('knock');
  const [selectedPillar, setSelectedPillar] = useState<AlexandriaPillarMeta | null>(null);
  const [almanacDateStr, setAlmanacDateStr] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [jargonSampleText, setJargonSampleText] = useState<string>(
    'In classic Rhetoric and Florilegium discipline, prudence anchors clear definitions alongside Scripture and primary sources.'
  );

  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(0);
  const immersionPassage =
    'Ask, and it shall be given you; seek, and ye shall find; knock, and it shall be opened unto you (Matt 7:7). Wisdom builds a steady house on clear truth, careful study, and daily faithfulness.';
  const sentenceTokens = tokenizePassageForImmersion(immersionPassage);

  const lunarAlmanac = calculateOfflineLunarEphemeris(
    almanacDateStr ? new Date(`${almanacDateStr}T12:00:00`) : new Date()
  );
  const jargonHits = extractGlossaryTermsFromText(jargonSampleText);
  const pillarNineMeta = ALEXANDRIA_20_PILLARS_REGISTRY.find((p) => p.number === 9) ?? ALEXANDRIA_20_PILLARS_REGISTRY[8];

  const currentLexCard = ALEXANDRIA_CORE_LEXICAL_VAULT[selectedHeadword] ?? ALEXANDRIA_CORE_LEXICAL_VAULT.prudence;
  const surfaceStyle = getEInkPaperSurfaceStyles(inkMode);
  const isEInk = inkMode === 'E_INK_PAPER';

  const handleNarrateActiveSentence = (idx: number) => {
    const token = sentenceTokens[idx];
    if (!token) return;
    triggerDoorKnockHapticAndSpring('SOFT_TICK');
    setActiveSentenceIdx(idx);
    whispersyncStore.saveBookmark({
      documentId: 'ALEXANDRIA-STUDY-READER',
      documentTitle: 'Alexandria Study Primer (Matt 7:7)',
      sentenceIndex: idx,
      totalSentences: sentenceTokens.length,
      characterOffset: token.startCharOffset,
      activeSentencePreview: token.rawText,
      updatedAtIso: new Date().toISOString(),
      sourceWing: isEInk ? 'READER_EINK' : 'WEB_DOCK'
    });
    speakUtterance({ text: token.normalizedSpokenText });
  };

  return (
    <section
      aria-label="Alexandria Study Studio · Mark VII.3"
      style={{
        ...surfaceStyle,
        borderRadius: '18px',
        padding: '16px',
        maxWidth: '980px',
        margin: '0 auto',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}
    >
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          borderBottom: isEInk ? '2px solid #000000' : '1px solid rgba(245, 158, 11, 0.4)',
          paddingBottom: '12px',
          marginBottom: '14px'
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: isEInk ? '#000000' : '#FDE68A' }}>
            🏛️ Alexandria Study Studio · Mark VII.3
          </h2>
          <div style={{ fontSize: '11px', color: isEInk ? '#000000' : '#34D399', fontFamily: 'monospace' }}>
            20 Alexandria Pillars · E-Ink Immersion TTS · 100% Offline
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          {(
            [
              { id: 'OBSIDIAN_OLED', label: '🌙 OLED' },
              { id: 'WARM_PARCHMENT', label: '📜 Parchment' },
              { id: 'E_INK_PAPER', label: '📄 E-Ink (0-Ghost)' }
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                triggerDoorKnockHapticAndSpring('SOFT_TICK');
                setInkMode(m.id);
              }}
              style={{
                padding: '5px 9px',
                borderRadius: '8px',
                border: isEInk ? '2px solid #000000' : '1px solid #D97706',
                background: inkMode === m.id ? (isEInk ? '#000000' : '#D97706') : 'transparent',
                color: inkMode === m.id ? '#FFFFFF' : isEInk ? '#000000' : '#FDE68A',
                fontWeight: 700,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              {m.label}
            </button>
          ))}
          {onClose && (
            <button
              type="button"
              onClick={() => {
                triggerDoorKnockHapticAndSpring('SOFT_TICK');
                onClose();
              }}
              style={{
                padding: '5px 10px',
                borderRadius: '8px',
                border: isEInk ? '2px solid #000000' : '1px solid #52525B',
                background: 'transparent',
                color: 'inherit',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              ✕ Close
            </button>
          )}
        </div>
      </header>

      <nav style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', marginBottom: '16px' }}>
        {[
          { id: 'ALEXANDRIA_20', label: 'I. 20 Alexandria Pillars' },
          { id: 'EINK_IMMERSION', label: 'II. E-Ink & Immersion Audio' }
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerDoorKnockHapticAndSpring('SOFT_TICK');
                setActiveTab(tab.id as typeof activeTab);
              }}
              style={{
                padding: '9px 6px',
                borderRadius: '10px',
                border: isEInk
                  ? '2px solid #000000'
                  : active
                  ? '2px solid #F59E0B'
                  : '1px solid #3F3F46',
                background: active
                  ? isEInk
                    ? '#000000'
                    : 'rgba(245, 158, 11, 0.22)'
                  : 'transparent',
                color: active ? '#FFFFFF' : isEInk ? '#000000' : '#E4E4E7',
                fontWeight: 800,
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === 'ALEXANDRIA_20' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #3F3F46' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <strong style={{ fontSize: '12px' }}>
                WING A (PILLARS 1–8): UNIFIED DICTIONARY, ROGET 6-CLASS, COLLOCATIONS &amp; *PIE ETYMOLOGY
              </strong>
              <div style={{ display: 'flex', gap: '6px' }}>
                {(['prudence', 'steward', 'torque'] as const).map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => setSelectedHeadword(word)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: '1px solid #D97706',
                      background: selectedHeadword === word ? '#D97706' : 'transparent',
                      color: selectedHeadword === word ? '#FFFFFF' : 'inherit',
                      fontWeight: 700,
                      fontSize: '11px',
                      cursor: 'pointer'
                    }}
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ fontSize: '15px', fontWeight: 800, marginBottom: '5px' }}>
              {currentLexCard.syllabification} <span style={{ fontWeight: 400 }}>{currentLexCard.ipa}</span> ·{' '}
              <em>{currentLexCard.partOfSpeech}</em> [{currentLexCard.rogetClass}]
            </div>
            <p style={{ margin: '0 0 6px 0', fontSize: '12px' }}>
              <strong>Primary Sense:</strong> {currentLexCard.sensesFrequencyOrder[0]}
            </p>
            <p style={{ margin: '0 0 6px 0', fontSize: '12px' }}>
              <strong>*PIE Etymology (Pillar 7):</strong> <code>{currentLexCard.etymology.pieRoot}</code> →{' '}
              {currentLexCard.etymology.lineageChain.join(' → ')}. <em>{currentLexCard.etymology.semanticShiftNote}</em>
            </p>
            <p style={{ margin: 0, fontSize: '11px' }}>
              <strong>Collocations (Pillar 6):</strong> Adjectives: [{currentLexCard.collocations.adjectivesBefore.join(', ')}] |
              Verbs: [{currentLexCard.collocations.verbsBefore.join(', ')}]
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
            <button
              type="button"
              onClick={() => {
                triggerDoorKnockHapticAndSpring('SOFT_TICK');
                setSelectedPillar(pillarNineMeta);
              }}
              style={{
                padding: '12px',
                borderRadius: '12px',
                border: selectedPillar?.number === 9
                  ? '2px solid #F59E0B'
                  : isEInk
                  ? '2px solid #000000'
                  : '1px solid #3F3F46',
                background: selectedPillar?.number === 9 ? 'rgba(245, 158, 11, 0.12)' : 'transparent',
                color: 'inherit',
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 800, marginBottom: '5px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>🌒 PILLAR 9: OFFLINE ASTRONOMICAL &amp; SABBATH ALMANAC</span>
                <span style={{ fontSize: '10px', opacity: 0.75 }}>Inspect →</span>
              </div>
              <div style={{ fontSize: '12px', lineHeight: 1.45 }}>
                <div><strong>Lunar Phase:</strong> {lunarAlmanac.phaseName} ({lunarAlmanac.illuminationPercent}% Lit · Day {lunarAlmanac.ageDays})</div>
                <div style={{ marginTop: '4px' }}>{lunarAlmanac.sabbathRhythmNote}</div>
              </div>
            </button>

            <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #3F3F46' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800 }}>⚖️ PILLAR 11: KWIC CONCORDANCE</span>
                <input
                  type="text"
                  value={kwicQuery}
                  onChange={(e) => setKwicQuery(e.target.value)}
                  placeholder="Search word..."
                  style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #71717A', fontSize: '11px', width: '100px', background: 'transparent', color: 'inherit' }}
                />
              </div>
              {runKwicConcordanceSearch(kwicQuery).map((hit) => (
                <div key={hit.reference} style={{ fontSize: '11px', marginTop: '4px' }}>
                  <strong>{hit.reference}:</strong> ...{hit.leftContext}{' '}
                  <mark style={{ background: '#FBBF24', color: '#000000', padding: '0 3px', fontWeight: 800 }}>
                    {hit.keywordMatched}
                  </mark>{' '}
                  {hit.rightContext}
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #D97706' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '8px' }}>
              ⚜️ PILLAR 17: THE FLORILEGIUM — INDEXED BY THE 8 PRAYER VIRTUES
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '9px' }}>
              {(
                ['FORTITUDE', 'JUSTICE', 'TEMPERANCE', 'PRUDENCE', 'PROVIDENCE', 'GRACE', 'MERCY', 'WISDOM'] as const
              ).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setSelectedVirtue(v)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '9999px',
                    border: '1px solid #D97706',
                    background: selectedVirtue === v ? '#D97706' : 'transparent',
                    color: selectedVirtue === v ? '#FFFFFF' : 'inherit',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
            {FLORILEGIUM_EIGHT_VIRTUES_VAULT.filter((m) => m.virtue === selectedVirtue).map((maxim) => (
              <div key={maxim.id} style={{ fontSize: '12px', lineHeight: 1.45 }}>
                <div>
                  &ldquo;<strong>{maxim.quoteOrScripture}</strong>&rdquo; — <em>{maxim.sourceCitation}</em>
                </div>
                <div style={{ marginTop: '4px', opacity: 0.9 }}>
                  <strong>W.E.D.N.E.S.D.A.Y. Steward Reflection:</strong> {maxim.stewardReflection}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(205px, 1fr))', gap: '7px' }}>
            {ALEXANDRIA_20_PILLARS_REGISTRY.map((p) => {
              const isSelected = selectedPillar?.number === p.number;
              return (
                <button
                  key={p.number}
                  type="button"
                  onClick={() => {
                    triggerDoorKnockHapticAndSpring('SOFT_TICK');
                    setSelectedPillar((prev) => (prev?.number === p.number ? null : p));
                  }}
                  style={{
                    padding: '9px 10px',
                    borderRadius: '8px',
                    border: isSelected
                      ? '2px solid #F59E0B'
                      : isEInk
                      ? '1.5px solid #000000'
                      : '1px solid #3F3F46',
                    background: isSelected ? (isEInk ? '#E4E4E7' : 'rgba(245, 158, 11, 0.14)') : 'transparent',
                    color: 'inherit',
                    textAlign: 'left',
                    fontSize: '11px',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 800, display: 'flex', justifyContent: 'space-between', gap: '4px' }}>
                    <span>{p.icon} {p.title}</span>
                    <span style={{ opacity: 0.65, fontSize: '10px' }}>{isSelected ? 'Open' : 'Inspect'}</span>
                  </div>
                  <div style={{ opacity: 0.82, marginTop: '2px' }}>{p.plainEnglishRole}</div>
                </button>
              );
            })}
          </div>

          {selectedPillar && (
            <div
              role="region"
              aria-label={`Pillar ${selectedPillar.number} Inspector`}
              style={{
                padding: '14px',
                borderRadius: '12px',
                border: isEInk ? '2px solid #000000' : '1.5px solid #F59E0B',
                background: isEInk ? '#F4F4F5' : 'rgba(245, 158, 11, 0.08)',
                fontSize: '12px',
                lineHeight: 1.5
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px', borderBottom: '1px solid rgba(161,161,170,0.3)', paddingBottom: '8px' }}>
                <div>
                  <strong style={{ fontSize: '14px' }}>{selectedPillar.icon} {selectedPillar.title}</strong>
                  <div style={{ fontSize: '11px', opacity: 0.8 }}>{selectedPillar.wing} · {selectedPillar.plainEnglishRole}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPillar(null)}
                  style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #71717A', background: 'transparent', color: 'inherit', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                >
                  ✕ Close Drawer
                </button>
              </div>

              {([1, 2, 6, 7].includes(selectedPillar.number)) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                    <strong>Inspect Lexical Entry:</strong>
                    {(['prudence', 'steward', 'torque'] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setSelectedHeadword(w)}
                        style={{
                          padding: '3px 9px',
                          borderRadius: '6px',
                          border: '1px solid #D97706',
                          background: selectedHeadword === w ? '#D97706' : 'transparent',
                          color: selectedHeadword === w ? '#FFFFFF' : 'inherit',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                  <div><strong>{currentLexCard.syllabification}</strong> {currentLexCard.ipa} · <em>{currentLexCard.partOfSpeech}</em> [{currentLexCard.rogetClass}]</div>
                  <div><strong>Frequency Sense:</strong> {currentLexCard.sensesFrequencyOrder.join(' / ')}</div>
                  <div><strong>Historical Sense:</strong> {currentLexCard.sensesHistoricalOrder.join(' · ')}</div>
                  <div><strong>Synonyms:</strong> {currentLexCard.synonyms.join(', ')} | <strong>Antonyms:</strong> {currentLexCard.antonyms.join(', ')}</div>
                  <div><strong>Collocations:</strong> Adj [{currentLexCard.collocations.adjectivesBefore.join(', ')}] · Verbs [{currentLexCard.collocations.verbsBefore.join(', ')}] · Prep [{currentLexCard.collocations.prepositions.join(', ')}]</div>
                  <div><strong>*PIE Root:</strong> <code>{currentLexCard.etymology.pieRoot}</code> → {currentLexCard.etymology.lineageChain.join(' → ')}</div>
                </div>
              )}

              {([3, 4].includes(selectedPillar.number)) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontWeight: 700 }}>
                    Offline Glossary &amp; Jargon Extractor (edit text to extract live terms):
                    <textarea
                      value={jargonSampleText}
                      onChange={(e) => setJargonSampleText(e.target.value)}
                      rows={2}
                      style={{ width: '100%', marginTop: '4px', padding: '6px', borderRadius: '6px', border: '1px solid #71717A', background: 'transparent', color: 'inherit', fontSize: '11px' }}
                    />
                  </label>
                  {jargonHits.length === 0 ? (
                    <div style={{ opacity: 0.75 }}>No domain jargon matched yet (try UDS, 0x27, AES-256-GCM, SecOC, EA888, MED17, or Florilegium).</div>
                  ) : (
                    jargonHits.map((h) => (
                      <div key={h.term} style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid rgba(161,161,170,0.35)' }}>
                        <strong>{h.term}</strong> [{h.domain}]: {h.definition}
                      </div>
                    ))
                  )}
                </div>
              )}

              {selectedPillar.number === 5 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div><strong>Biblical Hebrew &amp; Koine Greek Root Families:</strong></div>
                  {Object.values(ALEXANDRIA_CORE_LEXICAL_VAULT)
                    .filter((c) => Boolean(c.biblicalLexiconRoot))
                    .map((c) => (
                      <div key={c.headword} style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid rgba(161,161,170,0.35)' }}>
                        <strong>{c.headword}</strong> — {c.biblicalLexiconRoot!.originalScript} (<em>{c.biblicalLexiconRoot!.transliteration}</em>, {c.biblicalLexiconRoot!.strongsOrBdb}): {c.biblicalLexiconRoot!.rootMeaning}
                      </div>
                    ))}
                </div>
              )}

              {selectedPillar.number === 8 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {STYLE_GUIDE_COMPARATOR_TABLE.map((row) => (
                    <div key={row.topic} style={{ padding: '8px', borderRadius: '6px', border: '1px solid rgba(161,161,170,0.35)', fontSize: '11px' }}>
                      <div style={{ fontWeight: 800, marginBottom: '4px' }}>{row.topic}</div>
                      <div><strong>Chicago:</strong> {row.chicagoCmos}</div>
                      <div><strong>AP:</strong> {row.apStyle}</div>
                      <div><strong>APA 7:</strong> {row.apa7}</div>
                      <div><strong>MLA 9:</strong> {row.mla9}</div>
                      <div><strong>TypeScript:</strong> {row.typescriptCleanCode}</div>
                    </div>
                  ))}
                </div>
              )}

              {selectedPillar.number === 9 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                    Calculate Ephemeris for Date:
                    <input
                      type="date"
                      value={almanacDateStr}
                      onChange={(e) => setAlmanacDateStr(e.target.value)}
                      style={{ padding: '3px 6px', borderRadius: '6px', border: '1px solid #71717A', background: 'transparent', color: 'inherit', fontSize: '11px' }}
                    />
                  </label>
                  <div><strong>Phase:</strong> {lunarAlmanac.phaseName} · <strong>Illumination:</strong> {lunarAlmanac.illuminationPercent}% · <strong>Lunar Age:</strong> {lunarAlmanac.ageDays} / 29.53 days</div>
                  <div><strong>Sabbath Rhythm:</strong> {lunarAlmanac.sabbathRhythmNote}</div>
                </div>
              )}

              {([10, 12].includes(selectedPillar.number)) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {OFFLINE_GAZETTEER_CORE.map((g) => (
                    <div key={g.placeName} style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid rgba(161,161,170,0.35)', fontSize: '11px' }}>
                      <div><strong>{g.placeName}</strong> ({g.latitude.toFixed(4)}, {g.longitude.toFixed(4)} · {g.elevationM}m · {g.region})</div>
                      <div>Historical: {g.historicalNames.join(', ')}</div>
                      <div style={{ opacity: 0.85 }}>{g.significance}</div>
                    </div>
                  ))}
                </div>
              )}

              {selectedPillar.number === 11 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <strong>KWIC Query:</strong>
                    <input
                      type="text"
                      value={kwicQuery}
                      onChange={(e) => setKwicQuery(e.target.value)}
                      style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #71717A', background: 'transparent', color: 'inherit', fontSize: '11px' }}
                    />
                  </div>
                  {runKwicConcordanceSearch(kwicQuery).map((hit) => (
                    <div key={hit.reference} style={{ fontSize: '11px' }}>
                      <strong>{hit.reference}:</strong> ...{hit.leftContext} <mark style={{ background: '#FBBF24', color: '#000', padding: '0 3px' }}>{hit.keywordMatched}</mark> {hit.rightContext}
                    </div>
                  ))}
                </div>
              )}

              {selectedPillar.number === 14 && (
                <div style={{ fontSize: '11px' }}>
                  <strong>Quick Compendium Digest:</strong> Bosch MED17 (EA888 Gen 2: 258 lb-ft @ 1,500 RPM), ISO 14229 UDS 0x27 Seed-Key, QNX FAT32 500px Art Cap, and 3-2-1-1-0 Offline Ark resilience.
                </div>
              )}

              {selectedPillar.number === 17 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {FLORILEGIUM_EIGHT_VIRTUES_VAULT.filter((m) => m.virtue === selectedVirtue).map((maxim) => (
                    <div key={maxim.id}>
                      &ldquo;<strong>{maxim.quoteOrScripture}</strong>&rdquo; — <em>{maxim.sourceCitation}</em> · {maxim.stewardReflection}
                    </div>
                  ))}
                </div>
              )}

              {([13, 15, 16, 18, 19, 20].includes(selectedPillar.number)) && (
                <div style={{ fontSize: '11px' }}>
                  <strong>Offline Compilation Preview:</strong> Ready to assemble from your 40-book EPUB Vault, 31,102-verse KJV Scripture corpus, and EN/ES/FR Academic Lexicon. Use the launcher below to open the dedicated studio.
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                {onLaunchTool && ([1, 2, 6, 7, 16].includes(selectedPillar.number)) && (
                  <button
                    type="button"
                    onClick={() => onLaunchTool('dictionary')}
                    style={{ padding: '5px 11px', borderRadius: '7px', background: '#D97706', color: '#FFFFFF', border: 'none', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}
                  >
                    Open EN/ES/FR Dictionary →
                  </button>
                )}
                {onLaunchTool && ([5, 11, 17].includes(selectedPillar.number)) && (
                  <button
                    type="button"
                    onClick={() => onLaunchTool('bible')}
                    style={{ padding: '5px 11px', borderRadius: '7px', background: '#D97706', color: '#FFFFFF', border: 'none', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}
                  >
                    Open Holy Bible &amp; Liturgy →
                  </button>
                )}
                {onLaunchTool && ([3, 4, 10, 12, 13, 15, 18, 19, 20].includes(selectedPillar.number)) && (
                  <button
                    type="button"
                    onClick={() => onLaunchTool('learning')}
                    style={{ padding: '5px 11px', borderRadius: '7px', background: '#D97706', color: '#FFFFFF', border: 'none', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}
                  >
                    Open Reference Vault &amp; Learning Hub →
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('EINK_IMMERSION')}
                  style={{ padding: '5px 11px', borderRadius: '7px', border: '1px solid #D97706', background: 'transparent', color: 'inherit', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}
                >
                  Open E-Ink Immersion Reader →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'EINK_IMMERSION' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700 }}>
            📖 IMMERSION AUDIO READER + PRE-SPEECH NLP NORMALIZER + CROSS-WING WHISPERSYNC (TAP ANY SENTENCE)
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '64px 1fr 64px',
              gap: '8px',
              alignItems: 'stretch',
              padding: '12px',
              borderRadius: '12px',
              border: isEInk ? '2px solid #000000' : '1.5px solid #D97706'
            }}
          >
            <button
              type="button"
              onClick={() => handleNarrateActiveSentence(Math.max(0, activeSentenceIdx - 1))}
              style={{
                borderRadius: '8px',
                border: isEInk ? '2px solid #000000' : '1px solid #3F3F46',
                background: 'transparent',
                color: 'inherit',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              ◀ PREV
            </button>

            <div style={{ fontSize: '15px', lineHeight: 1.7, padding: '6px' }}>
              {sentenceTokens.map((tok) => {
                const isCurrent = tok.index === activeSentenceIdx;
                return (
                  <span
                    key={tok.index}
                    onClick={() => handleNarrateActiveSentence(tok.index)}
                    style={{
                      padding: '2px 4px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      backgroundColor: isCurrent ? '#FDE047' : 'transparent',
                      color: isCurrent ? '#000000' : 'inherit',
                      fontWeight: isCurrent ? 700 : 400
                    }}
                  >
                    {tok.rawText}{' '}
                  </span>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                handleNarrateActiveSentence(Math.min(sentenceTokens.length - 1, activeSentenceIdx + 1))
              }
              style={{
                borderRadius: '8px',
                border: isEInk ? '2px solid #000000' : '1px solid #3F3F46',
                background: 'transparent',
                color: 'inherit',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              NEXT ▶
            </button>
          </div>

          <div
            style={{
              padding: '11px',
              borderRadius: '10px',
              border: isEInk ? '2px solid #000000' : '1px solid #3F3F46',
              fontFamily: 'monospace',
              fontSize: '11px'
            }}
          >
            <div>
              <strong>Raw Written Sentence:</strong> {sentenceTokens[activeSentenceIdx]?.rawText}
            </div>
            <div style={{ marginTop: '5px' }}>
              <strong>Pre-Speech NLP Normalized Output (Spoken by Baritone):</strong>{' '}
              {sentenceTokens[activeSentenceIdx]?.normalizedSpokenText}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
