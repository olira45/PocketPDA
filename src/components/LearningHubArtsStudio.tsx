// ============================================================================
// POCKET PDA — LEARNING HUB INTERACTIVE MUSIC & ART STUDIO
// Target: src/components/LearningHubArtsStudio.tsx
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import { Eye, Music, Palette, Play, Sparkles, Square, Volume2 } from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import {
  ART_APPRECIATION_CARDS,
  PIANO_KEYS,
  PIANO_PATTERNS,
  VOCAL_PARTS,
  getArtsStageGuidance,
  playNoteSequence,
  playPianoNote,
  type ArtMediumCategory,
  type VocalPartId,
} from '../lib/learning-hub-arts';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';

export interface LearningHubArtsStudioProps {
  mode: 'music' | 'art';
  educationStage: EducationStage;
  isDark?: boolean;
  onSaveToNotes: (title: string, body: string, tags: string[]) => void;
}

export default function LearningHubArtsStudio({
  mode,
  educationStage,
  isDark = false,
  onSaveToNotes,
}: LearningHubArtsStudioProps) {
  const [selectedPart, setSelectedPart] = useState<VocalPartId>('tenor');
  const [activeMidi, setActiveMidi] = useState<number | null>(null);
  const [lastPlayedNote, setLastPlayedNote] = useState<string>('C4');
  const [artCategory, setArtCategory] = useState<'all' | ArtMediumCategory>('all');
  const [selectedArtId, setSelectedArtId] = useState<string>(ART_APPRECIATION_CARDS[0].id);
  const stopSeqRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopSeqRef.current?.();
      stopSpeaking();
    };
  }, []);

  const vocal = VOCAL_PARTS.find((v) => v.id === selectedPart) ?? VOCAL_PARTS[0];
  const filteredArt =
    artCategory === 'all'
      ? ART_APPRECIATION_CARDS
      : ART_APPRECIATION_CARDS.filter((c) => c.category === artCategory);
  const activeArt = filteredArt.find((c) => c.id === selectedArtId) ?? filteredArt[0];

  const cardCls = isDark
    ? 'border-white/15 bg-white/[0.04] text-[#e6e4d8]'
    : 'border-[#dfd9c7] bg-white text-[#263e37]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#687970]';

  const handlePlayWarmup = () => {
    stopSeqRef.current?.();
    const seq = vocal.warmupMidi.map((midi) => ({ midi, durationMs: 360 }));
    stopSeqRef.current = playNoteSequence(seq, setActiveMidi);
  };

  const handlePlayPattern = (patternId: string) => {
    stopSeqRef.current?.();
    const pat = PIANO_PATTERNS.find((p) => p.id === patternId);
    if (!pat) return;
    stopSeqRef.current = playNoteSequence(pat.notes, setActiveMidi);
  };

  if (mode === 'music') {
    const whiteKeys = PIANO_KEYS.filter((k) => !k.isBlack);
    return (
      <div className="space-y-4">
        <div className={`rounded-2xl border p-4 ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Music size={18} className="text-[#9a5b25]" />
              <h3 className="font-display text-lg font-bold">Vocal Conservatory &amp; Piano Lab</h3>
            </div>
            <button
              type="button"
              onClick={() => speakUtterance({ text: getArtsStageGuidance(educationStage, 'music'), source: 'hub-music' })}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
            >
              <Volume2 size={12} /> Read Focus
            </button>
          </div>
          <p className={`mt-1.5 text-xs leading-relaxed ${subText}`}>
            {getArtsStageGuidance(educationStage, 'music')}
          </p>
        </div>

        <div className={`rounded-2xl border p-4 space-y-3 ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold">1. Sing Your Part: Soprano · Alto · Tenor · Baritone</h4>
            <div className="flex flex-wrap gap-1.5">
              {VOCAL_PARTS.map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  data-testid={`vocal-part-${vp.id}`}
                  onClick={() => setSelectedPart(vp.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    selectedPart === vp.id
                      ? 'bg-[#9a5b25] text-white shadow-sm'
                      : 'border border-current/20 opacity-80 hover:opacity-100'
                  }`}
                >
                  {vp.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-current/12 p-3 space-y-1.5">
              <p><strong>Full Range:</strong> {vocal.rangeLabel}</p>
              <p><strong>Comfort Zone (Tessitura):</strong> {vocal.tessitura}</p>
              <p><strong>Typical Role:</strong> {vocal.repertoireExample}</p>
            </div>
            <div className="rounded-xl border border-current/12 p-3 space-y-1.5">
              <p><strong>Technique Tip:</strong> {vocal.postureTip}</p>
              <p><strong>Breathing Drill:</strong> {vocal.breathingDrill}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlayWarmup}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-bold text-white"
            >
              <Play size={13} /> Play {vocal.name} 5-Note Warmup
            </button>
            <button
              type="button"
              onClick={() => {
                stopSeqRef.current?.();
                setActiveMidi(null);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-2 text-xs font-semibold"
            >
              <Square size={12} /> Stop
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveToNotes(
                  `Vocal Practice: ${vocal.name}`,
                  `Range: ${vocal.rangeLabel}\nTessitura: ${vocal.tessitura}\nTechnique: ${vocal.postureTip}\nBreathing: ${vocal.breathingDrill}`,
                  ['music', 'vocal', vocal.id],
                )
              }
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-2 text-xs font-semibold"
            >
              <Sparkles size={12} /> Save Drill to Notes
            </button>
          </div>
        </div>

        <div className={`rounded-2xl border p-4 space-y-3 ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold">2. Interactive Piano Keyboard (C3 – C5)</h4>
              <p className={`text-[11px] ${subText}`}>
                Tap any key to match pitch. Highlighted keys show your <strong>{vocal.name}</strong> range. Last played: <strong>{lastPlayedNote}</strong>
              </p>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="flex min-w-[540px] gap-1">
              {whiteKeys.map((k) => {
                const inVoiceRange = k.midi >= vocal.lowMidi && k.midi <= vocal.highMidi;
                const isLit = activeMidi === k.midi;
                return (
                  <button
                    key={k.midi}
                    type="button"
                    onClick={() => {
                      setActiveMidi(k.midi);
                      setLastPlayedNote(k.note);
                      playPianoNote(k.midi, 520);
                      window.setTimeout(() => setActiveMidi((cur) => (cur === k.midi ? null : cur)), 260);
                    }}
                    className={`flex h-28 flex-1 flex-col items-center justify-end rounded-b-xl border pb-2 text-[10px] font-bold transition active:scale-95 ${
                      isLit
                        ? 'border-amber-500 bg-amber-300 text-slate-950'
                        : inVoiceRange
                          ? 'border-[#45695a]/50 bg-[#eef5f0] text-[#223830]'
                          : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <span>{k.note}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PIANO_KEYS.filter((k) => k.isBlack).map((k) => (
              <button
                key={k.midi}
                type="button"
                onClick={() => {
                  setActiveMidi(k.midi);
                  setLastPlayedNote(k.note);
                  playPianoNote(k.midi, 500);
                  window.setTimeout(() => setActiveMidi((cur) => (cur === k.midi ? null : cur)), 260);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition ${
                  activeMidi === k.midi ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-white hover:bg-slate-700'
                }`}
              >
                {k.note}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PIANO_PATTERNS.map((pat) => (
              <button
                key={pat.id}
                type="button"
                onClick={() => handlePlayPattern(pat.id)}
                className="rounded-xl border border-current/15 p-2.5 text-left text-xs hover:bg-black/5"
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{pat.title}</span>
                  <Play size={12} className="text-[#45695a]" />
                </div>
                <p className={`mt-1 text-[11px] ${subText}`}>{pat.description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette size={18} className="text-[#8b4566]" />
            <h3 className="font-display text-lg font-bold">Art Appreciation &amp; Visual Literacy Studio</h3>
          </div>
          <button
            type="button"
            onClick={() => speakUtterance({ text: getArtsStageGuidance(educationStage, 'art'), source: 'hub-art' })}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
          >
            <Volume2 size={12} /> Read Focus
          </button>
        </div>
        <p className={`mt-1.5 text-xs leading-relaxed ${subText}`}>
          {getArtsStageGuidance(educationStage, 'art')}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', 'All Mediums'],
            ['painting', 'Painting'],
            ['sculpture_architecture', 'Sculpture & Architecture'],
            ['sacred_manuscript', 'Manuscripts & Sacred Art'],
            ['photography_print', 'Photo & Print'],
            ['folk_design', 'Folk & Textile Craft'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setArtCategory(id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              artCategory === id ? 'bg-[#8b4566] text-white' : 'border border-current/20 opacity-80'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filteredArt.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => setSelectedArtId(card.id)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              activeArt?.id === card.id
                ? 'border-[#8b4566] bg-[#8b4566]/15 text-[#8b4566] dark:text-pink-200'
                : 'border-current/15 opacity-80 hover:opacity-100'
            }`}
          >
            {card.title}
          </button>
        ))}
      </div>

      {activeArt && (
        <div className={`rounded-2xl border p-4 space-y-3 text-xs ${cardCls}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="font-display text-lg font-bold">{activeArt.title}</h4>
              <p className={subText}>{activeArt.era} · Key Figures: {activeArt.keyArtists}</p>
            </div>
            <div className="flex items-center gap-1.5">
              {activeArt.paletteHex.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  className="h-6 w-6 rounded-full border border-black/15 shadow-sm"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-current/12 p-3">
              <p className="font-bold flex items-center gap-1.5"><Eye size={13} /> Composition &amp; Form</p>
              <p className="mt-1 leading-relaxed">{activeArt.compositionFocus}</p>
            </div>
            <div className="rounded-xl border border-current/12 p-3">
              <p className="font-bold flex items-center gap-1.5"><Sparkles size={13} /> How to Look Closer</p>
              <p className="mt-1 leading-relaxed">{activeArt.whatToNotice}</p>
            </div>
          </div>

          <div className="rounded-xl bg-black/[0.04] dark:bg-white/[0.05] p-3">
            <strong>Reflection Prompt:</strong> {activeArt.reflectionPrompt}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                speakUtterance({
                  text: `${activeArt.title}. ${activeArt.compositionFocus} ${activeArt.whatToNotice}`,
                  source: 'hub-art',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#8b4566] px-4 py-2 text-xs font-bold text-white"
            >
              <Volume2 size={13} /> Narrate Study Card
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveToNotes(
                  `Art Study: ${activeArt.title}`,
                  `Era: ${activeArt.era}\nArtists: ${activeArt.keyArtists}\nComposition: ${activeArt.compositionFocus}\nObservation: ${activeArt.whatToNotice}\nQuestion: ${activeArt.reflectionPrompt}`,
                  ['art', 'appreciation', activeArt.category],
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-4 py-2 text-xs font-semibold"
            >
              Save Art Study to Notes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
