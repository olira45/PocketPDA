// src/components/AlexandriaStudioModal.tsx — Mark VI Colossal v6.1.6
// Unified 3-Wing Alexandria 20-Pillar Studio + E-Ink Immersion Reader + Automotive Embedded CAN Lab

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
import {
  auditQnxFat32SdxcManifest,
  AUTO_CYBER_DEFENSE_CHECKLIST,
  computeOfflinePntTelemetry,
  downloadVcfGeoCards,
  inspectLongCodingHexString,
  simulateEducationalUds0x27Handshake,
  SOCKETCAN_DIFFERENTIAL_SANDBOX_FRAMES,
  toggleLongCodingBit,
  type AudiVcfGeoWaypoint,
} from '../lib/auto-can-embedded-dossier';
import { speakUtterance } from '../lib/voice-service';
import { triggerDoorKnockHapticAndSpring } from '../lib/door-physics-asmr';

export interface AlexandriaStudioModalProps {
  readonly onClose?: () => void;
  readonly onLaunchTool?: (tool: 'dictionary' | 'bible' | 'learning' | 'office') => void;
}

export const AlexandriaStudioModal: React.FC<AlexandriaStudioModalProps> = ({ onClose, onLaunchTool }) => {
  const [activeTab, setActiveTab] = useState<'ALEXANDRIA_20' | 'EINK_IMMERSION' | 'AUTO_CAN_LAB'>('ALEXANDRIA_20');
  const [inkMode, setInkMode] = useState<DisplayInkMode>('OBSIDIAN_OLED');
  const [selectedHeadword, setSelectedHeadword] = useState<string>('prudence');
  const [selectedVirtue, setSelectedVirtue] = useState<FlorilegiumVirtue>('FORTITUDE');
  const [kwicQuery, setKwicQuery] = useState<string>('knock');
  const [selectedPillar, setSelectedPillar] = useState<AlexandriaPillarMeta | null>(null);
  const [almanacDateStr, setAlmanacDateStr] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [jargonSampleText, setJargonSampleText] = useState<string>(
    'On the EA888 Gen 2 Bosch MED17 ECU, UDS Service 0x27 Seed-Key and SecOC AES-256-GCM frames align with the Florilegium discipline.'
  );

  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(0);
  const immersionPassage =
    'Ask, and it shall be given you; seek, and ye shall find; knock, and it shall be opened unto you (Matt 7:7). On the 2013 Audi Q5 EA888 Gen 2 governed by Bosch MED17, UDS Service 0x27 secures diagnostic access while SecOC protects modern CAN frames.';
  const sentenceTokens = tokenizePassageForImmersion(immersionPassage);

  const [codingHex, setCodingHex] = useState<string>('26 00 10 31 06 34');
  const codingInspection = inspectLongCodingHexString(codingHex);
  const udsHandshake = simulateEducationalUds0x27Handshake();
  const lunarAlmanac = calculateOfflineLunarEphemeris(
    almanacDateStr ? new Date(`${almanacDateStr}T12:00:00`) : new Date()
  );
  const jargonHits = extractGlossaryTermsFromText(jargonSampleText);
  const pillarNineMeta = ALEXANDRIA_20_PILLARS_REGISTRY.find((p) => p.number === 9) ?? ALEXANDRIA_20_PILLARS_REGISTRY[8];

  const [qnxTotalFiles, setQnxTotalFiles] = useState(4200);
  const [qnxFolderFiles, setQnxFolderFiles] = useState(450);
  const [qnxDepth, setQnxDepth] = useState(4);
  const [qnxCoverPx, setQnxCoverPx] = useState(500);
  const [qnxFs, setQnxFs] = useState<'FAT32' | 'exFAT' | 'NTFS'>('FAT32');
  const qnxAudit = auditQnxFat32SdxcManifest({
    totalFiles: qnxTotalFiles,
    maxFilesPerFolder: qnxFolderFiles,
    maxDepth: qnxDepth,
    maxCoverPx: qnxCoverPx,
    filesystem: qnxFs,
  });

  const [vcfName, setVcfName] = useState('Audi Q5 Home Anchor');
  const [vcfLat, setVcfLat] = useState('35.061500');
  const [vcfLng, setVcfLng] = useState('-89.908200');
  const [vcfNotice, setVcfNotice] = useState('');

  const [pntDays, setPntDays] = useState(1);
  const [pntTunnelSec, setPntTunnelSec] = useState(120);
  const pntTelemetry = computeOfflinePntTelemetry({ orbitDays: pntDays, tunnelSeconds: pntTunnelSec });

  const currentLexCard = ALEXANDRIA_CORE_LEXICAL_VAULT[selectedHeadword] ?? ALEXANDRIA_CORE_LEXICAL_VAULT.prudence;
  const surfaceStyle = getEInkPaperSurfaceStyles(inkMode);
  const isEInk = inkMode === 'E_INK_PAPER';

  const handleNarrateActiveSentence = (idx: number) => {
    const token = sentenceTokens[idx];
    if (!token) return;
    triggerDoorKnockHapticAndSpring('SOFT_TICK');
    setActiveSentenceIdx(idx);
    whispersyncStore.saveBookmark({
      documentId: 'V615-GRAND-SYNTHESIS-READER',
      documentTitle: 'Grand Synthesis Primer (Matt 7:7 & EA888)',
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
      aria-label="Mark VI Colossal v6.1.6 — Grand Synthesis Studio"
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
            🏛️ W.E.D.N.E.S.D.A.Y. GRAND SYNTHESIS STUDIO · v6.1.6
          </h2>
          <div style={{ fontSize: '11px', color: isEInk ? '#000000' : '#34D399', fontFamily: 'monospace' }}>
            20 Alexandria Pillars · E-Ink Immersion TTS · Automotive Embedded CAN Lab · 100% Offline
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

      <nav style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '16px' }}>
        {[
          { id: 'ALEXANDRIA_20', label: 'I. 20 Alexandria Pillars' },
          { id: 'EINK_IMMERSION', label: 'II. E-Ink & Immersion Audio' },
          { id: 'AUTO_CAN_LAB', label: 'III. Automotive CAN Lab' }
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
                {selectedPillar.number === 14 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('AUTO_CAN_LAB')}
                    style={{ padding: '5px 11px', borderRadius: '7px', background: '#0284C7', color: '#FFFFFF', border: 'none', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}
                  >
                    Open Automotive CAN Lab →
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

      {activeTab === 'AUTO_CAN_LAB' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #F59E0B' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>
              🔧 MODULE 1: UDS (ISO 14229) BITWISE LONG-CODING INSPECTOR &amp; SERVICE 0x27 SEED-KEY SIMULATOR
            </div>
            <div style={{ fontFamily: 'monospace', fontSize: '12px', marginBottom: '9px' }}>
              Active VAG Long-Coding Hex: <strong>{codingHex}</strong> | Binary:{' '}
              {codingInspection.bytesBinary.join(' ')}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '6px', marginBottom: '10px' }}>
              {codingInspection.bitDescriptors.slice(0, 6).map((b) => (
                <label
                  key={`${b.byteIndex}-${b.bitIndex}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '11px',
                    padding: '6px',
                    borderRadius: '6px',
                    border: '1px solid #3F3F46',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={b.isSet}
                    onChange={() => setCodingHex(toggleLongCodingBit(codingHex, b.byteIndex, b.bitIndex))}
                  />
                  <span>{b.featureLabel}</span>
                </label>
              ))}
            </div>

            <div style={{ fontFamily: 'monospace', fontSize: '11px', lineHeight: 1.55 }}>
              <div><strong>UDS 0x27 Step 1:</strong> {udsHandshake.step1RequestHex}</div>
              <div><strong>UDS 0x27 Step 2:</strong> {udsHandshake.step2SimulatedSeedHex}</div>
              <div><strong>UDS 0x27 Step 3:</strong> {udsHandshake.step3DerivedKeyHex}</div>
              <div><strong>UDS 0x27 Step 4:</strong> {udsHandshake.step4ResponseHex}</div>
            </div>
          </div>

          <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #38BDF8' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>
              📡 MODULE 4: OFFLINE SOCKETCAN / SAVVYCAN DIFFERENTIAL PACKET ANALYZER (2013 AUDI Q5 B8.5)
            </div>
            {SOCKETCAN_DIFFERENTIAL_SANDBOX_FRAMES.map((frame) => (
              <div
                key={frame.canIdHex}
                style={{
                  padding: '8px',
                  borderRadius: '8px',
                  border: '1px solid #27272A',
                  marginBottom: '7px',
                  fontFamily: 'monospace',
                  fontSize: '11px'
                }}
              >
                <div>
                  <strong>CAN ID {frame.canIdHex}</strong> — {frame.subsystem}
                </div>
                <div>
                  Baseline : {frame.baselineBytesHex.join(' ')} → Triggered:{' '}
                  {frame.triggeredBytesHex.map((byte, idx) => (
                    <span
                      key={idx}
                      style={{
                        fontWeight: frame.changedByteIndices.includes(idx) ? 900 : 400,
                        textDecoration: frame.changedByteIndices.includes(idx) ? 'underline' : 'none',
                        marginRight: '5px'
                      }}
                    >
                      {byte}
                    </span>
                  ))}
                </div>
                <div style={{ marginTop: '2px' }}>Decode: {frame.engineeringDecode}</div>
              </div>
            ))}
          </div>

          <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #34D399' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>
              🛡️ MODULE 5: AUTOMOTIVE CYBERSECURITY (UN ECE R155 · SFD · SecOC AES-CMAC · UWB) &amp; OWNER DEFENSE
            </div>
            {AUTO_CYBER_DEFENSE_CHECKLIST.map((item) => (
              <div key={item.id} style={{ marginBottom: '9px', fontSize: '11px', lineHeight: 1.45 }}>
                <div>
                  <strong>{item.threatName}:</strong> {item.technicalMechanism}
                </div>
                <div>
                  <em>2026 Cryptographic Standard:</em> {item.modernCryptographicStandard}
                </div>
                <div>
                  <strong>Actionable Owner Defense:</strong> {item.ownerActionableDefense}
                </div>
              </div>
            ))}
          </div>

          <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #A855F7' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>
              💾 MODULE 6: 2013 AUDI Q5 QNX FAT32 SDXC COMPLIANCE AUDITOR —{' '}
              <span style={{ color: qnxAudit.compliant ? '#34D399' : '#F87171' }}>
                {qnxAudit.compliant ? 'PASS (QNX READY)' : 'NON-COMPLIANT'}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px', marginBottom: '8px', fontSize: '11px' }}>
              <label>Total Files: <input type="number" value={qnxTotalFiles} onChange={(e) => setQnxTotalFiles(Number(e.target.value) || 0)} style={{ width: '76px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '2px 5px' }} /></label>
              <label>Folder Max: <input type="number" value={qnxFolderFiles} onChange={(e) => setQnxFolderFiles(Number(e.target.value) || 0)} style={{ width: '68px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '2px 5px' }} /></label>
              <label>Folder Depth: <input type="number" value={qnxDepth} onChange={(e) => setQnxDepth(Number(e.target.value) || 0)} style={{ width: '50px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '2px 5px' }} /></label>
              <label>Art px: <input type="number" value={qnxCoverPx} onChange={(e) => setQnxCoverPx(Number(e.target.value) || 0)} style={{ width: '60px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '2px 5px' }} /></label>
              <label>
                Format:{' '}
                <select value={qnxFs} onChange={(e) => setQnxFs(e.target.value as 'FAT32' | 'exFAT' | 'NTFS')} style={{ background: '#18181B', color: '#F4F4F5', border: '1px solid #52525B', borderRadius: '4px', padding: '2px 5px' }}>
                  <option value="FAT32">FAT32</option>
                  <option value="exFAT">exFAT</option>
                  <option value="NTFS">NTFS</option>
                </select>
              </label>
            </div>
            <div style={{ fontSize: '11px', lineHeight: 1.5 }}>
              {qnxAudit.checks.map((c) => (
                <div key={c.rule}>
                  <strong>{c.pass ? '✓' : '✗'} {c.rule}:</strong> {c.value} (Cap: {c.limit}){!c.pass ? ` — Fix: ${c.fixHint}` : ''}
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #EC4899' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>
              📍 MODULE 7: AUDI MMI 3G+ .VCF GEO WAYPOINT EXPORTER + OFFLINE PNT RELATIVISTIC / ZUPT LAB
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px', fontSize: '11px' }}>
              <input value={vcfName} onChange={(e) => setVcfName(e.target.value)} placeholder="Waypoint Name" style={{ flex: '1 1 160px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '4px 6px' }} />
              <input value={vcfLat} onChange={(e) => setVcfLat(e.target.value)} placeholder="Lat" style={{ width: '95px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '4px 6px' }} />
              <input value={vcfLng} onChange={(e) => setVcfLng(e.target.value)} placeholder="Lng" style={{ width: '95px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '4px 6px' }} />
              <button
                type="button"
                onClick={() => {
                  const list: AudiVcfGeoWaypoint[] = [];
                  try {
                    const raw = localStorage.getItem('meridian_offline_waypoints_v1');
                    if (raw) {
                      const arr = JSON.parse(raw) as Array<{ label?: string; name?: string; lat?: number; lng?: number; category?: string }>;
                      for (const wp of arr) {
                        if (typeof wp.lat === 'number' && typeof wp.lng === 'number') {
                          list.push({ name: wp.label || wp.name || 'Saved Pin', lat: wp.lat, lng: wp.lng, category: wp.category });
                        }
                      }
                    }
                  } catch {}
                  const parsedLat = parseFloat(vcfLat);
                  const parsedLng = parseFloat(vcfLng);
                  if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
                    list.unshift({ name: vcfName || 'Custom Destination', lat: parsedLat, lng: parsedLng, category: 'AUDI-Q5' });
                  }
                  downloadVcfGeoCards(list);
                  setVcfNotice(`Exported ${Math.max(1, list.length)} MMI vCard GEO waypoint(s) (.vcf).`);
                }}
                style={{ padding: '4px 10px', borderRadius: '6px', fontWeight: 700, background: '#EC4899', color: '#FFFFFF', border: 'none', cursor: 'pointer' }}
              >
                Export .VCF (GEO)
              </button>
            </div>
            {vcfNotice && <div style={{ fontSize: '11px', marginBottom: '6px', color: '#34D399' }}>{vcfNotice}</div>}

            <div style={{ borderTop: '1px solid #27272A', paddingTop: '8px', marginTop: '6px', fontSize: '11px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '6px' }}>
                <label>Unadjusted Orbit Days: <input type="number" min={1} max={30} value={pntDays} onChange={(e) => setPntDays(Number(e.target.value) || 1)} style={{ width: '56px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '2px 5px' }} /></label>
                <label>Tunnel Dead-Reckoning (sec): <input type="number" min={10} max={600} value={pntTunnelSec} onChange={(e) => setPntTunnelSec(Number(e.target.value) || 10)} style={{ width: '64px', background: 'transparent', border: '1px solid #52525B', borderRadius: '4px', padding: '2px 5px' }} /></label>
              </div>
              <div style={{ fontFamily: 'monospace', lineHeight: 1.5 }}>
                <div><strong>GPS Relativity:</strong> SR ({pntTelemetry.specialRelUsPerDay} us/d) + GR (+{pntTelemetry.generalRelUsPerDay} us/d) = <strong>+{pntTelemetry.netClockUsPerDay} us/day</strong> ({pntTelemetry.uncorrectedRangeErrorKm} km uncorrected drift over {pntDays}d)</div>
                <div><strong>ZUPT Drift Suppression:</strong> Unclamped IMU Drift = {pntTelemetry.zuptDriftUnclampedMeters} m → ZUPT Periodic Clamp = <strong>{pntTelemetry.zuptDriftClampedMeters} m</strong></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
