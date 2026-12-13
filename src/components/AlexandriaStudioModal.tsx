// src/components/AlexandriaStudioModal.tsx — Mark VI Colossal v6.1.6
// Unified 3-Wing Alexandria 20-Pillar Studio + E-Ink Immersion Reader + Automotive Embedded CAN Lab

import React, { useState } from 'react';
import {
  ALEXANDRIA_20_PILLARS_REGISTRY,
  ALEXANDRIA_CORE_LEXICAL_VAULT,
  FLORILEGIUM_EIGHT_VIRTUES_VAULT,
  type FlorilegiumVirtue,
  calculateOfflineLunarEphemeris,
  runKwicConcordanceSearch
} from '../lib/alexandria-20-pillars';
import {
  type DisplayInkMode,
  getEInkPaperSurfaceStyles,
  tokenizePassageForImmersion,
  whispersyncStore
} from '../lib/immersion-reader-engine';
import {
  inspectLongCodingHexString,
  toggleLongCodingBit,
  simulateEducationalUds0x27Handshake,
  SOCKETCAN_DIFFERENTIAL_SANDBOX_FRAMES,
  AUTO_CYBER_DEFENSE_CHECKLIST
} from '../lib/auto-can-embedded-dossier';
import { speakUtterance } from '../lib/voice-service';
import { triggerDoorKnockHapticAndSpring } from '../lib/door-physics-asmr';

export interface AlexandriaStudioModalProps {
  readonly onClose?: () => void;
}

export const AlexandriaStudioModal: React.FC<AlexandriaStudioModalProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<'ALEXANDRIA_20' | 'EINK_IMMERSION' | 'AUTO_CAN_LAB'>('ALEXANDRIA_20');
  const [inkMode, setInkMode] = useState<DisplayInkMode>('OBSIDIAN_OLED');
  const [selectedHeadword, setSelectedHeadword] = useState<string>('prudence');
  const [selectedVirtue, setSelectedVirtue] = useState<FlorilegiumVirtue>('FORTITUDE');
  const [kwicQuery, setKwicQuery] = useState<string>('knock');

  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(0);
  const immersionPassage =
    'Ask, and it shall be given you; seek, and ye shall find; knock, and it shall be opened unto you (Matt 7:7). On the 2013 Audi Q5 EA888 Gen 2 governed by Bosch MED17, UDS Service 0x27 secures diagnostic access while SecOC protects modern CAN frames.';
  const sentenceTokens = tokenizePassageForImmersion(immersionPassage);

  const [codingHex, setCodingHex] = useState<string>('26 00 10 31 06 34');
  const codingInspection = inspectLongCodingHexString(codingHex);
  const udsHandshake = simulateEducationalUds0x27Handshake();
  const lunarAlmanac = calculateOfflineLunarEphemeris();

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
            <div style={{ padding: '12px', borderRadius: '12px', border: isEInk ? '2px solid #000000' : '1px solid #3F3F46' }}>
              <div style={{ fontSize: '11px', fontWeight: 800, marginBottom: '5px' }}>
                🌒 PILLAR 9: OFFLINE ASTRONOMICAL &amp; SABBATH ALMANAC
              </div>
              <div style={{ fontSize: '12px', lineHeight: 1.45 }}>
                <div><strong>Lunar Phase:</strong> {lunarAlmanac.phaseName} ({lunarAlmanac.illuminationPercent}% Lit · Day {lunarAlmanac.ageDays})</div>
                <div style={{ marginTop: '4px' }}>{lunarAlmanac.sabbathRhythmNote}</div>
              </div>
            </div>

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
            {ALEXANDRIA_20_PILLARS_REGISTRY.map((p) => (
              <div
                key={p.number}
                style={{
                  padding: '8px 9px',
                  borderRadius: '8px',
                  border: isEInk ? '1.5px solid #000000' : '1px solid #27272A',
                  fontSize: '11px'
                }}
              >
                <div style={{ fontWeight: 800 }}>
                  {p.icon} {p.title}
                </div>
                <div style={{ opacity: 0.82, marginTop: '2px' }}>{p.plainEnglishRole}</div>
              </div>
            ))}
          </div>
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
        </div>
      )}
    </section>
  );
};
