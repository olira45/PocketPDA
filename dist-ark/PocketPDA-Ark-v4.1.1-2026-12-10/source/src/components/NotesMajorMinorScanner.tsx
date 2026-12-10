// NotesMajorMinorScanner.tsx
// 100% Offline Major Pillars vs. Minor Details Scanner + Course Major/Minor Tagging + Teach-Back to Wednesday

import React, { useMemo } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  Layers,
  ListTree,
  ScanSearch,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { setActiveDeskSnapshot, summonWednesdayDrawer } from '../lib/wednesday-desk';
import {
  extractKeyTermsNlp,
  extractRankedSentences,
  splitIntoSentences,
} from '../lib/wednesday-offline-nlp';

interface NotesMajorMinorScannerProps {
  title: string;
  body: string;
  tags: string[];
  onToggleTag: (tag: 'major' | 'minor') => void;
  onApplyOutline: (outlinedText: string) => void;
  onCreateMajorFlashcards: (majorText: string) => void;
  onClose: () => void;
}

const MAJOR_CUE_RE =
  /\b(thesis|main|major|core|central|principle|therefore|conclusion|key|fundamental|purpose|causes?|defines?|definition|must|always|essential|law|rule|argument)\b/i;
const MINOR_CUE_RE =
  /\b(for example|e\.g\.|i\.e\.|such as|specifically|footnote|detail|minor|instance|for instance|note:|aside|appendix|circa|approx)\b/i;

export const NotesMajorMinorScanner: React.FC<NotesMajorMinorScannerProps> = ({
  title,
  body,
  tags,
  onToggleTag,
  onApplyOutline,
  onCreateMajorFlashcards,
  onClose,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();

  const copy = (_l: string, en: string, es: string, fr: string) =>
    lang === 'es' ? es : lang === 'fr' ? fr : en;

  const analysis = useMemo(() => {
    const cleanBody = body.trim();
    if (!cleanBody) {
      return { majors: [] as string[], minors: [] as string[], keyTerms: [] as string[] };
    }

    const rawLines = cleanBody
      .split(/\n+/)
      .map(l => l.trim())
      .filter(Boolean);

    const units: string[] = [];
    const seen = new Set<string>();

    for (const line of rawLines) {
      const stripped = line.replace(/^[-*•]\s+/, '').trim();
      if (/^#{1,4}\s+/.test(line) || line.length <= 120) {
        if (stripped && !seen.has(stripped.toLowerCase())) {
          seen.add(stripped.toLowerCase());
          units.push(line);
        }
      } else {
        for (const s of splitIntoSentences(line)) {
          const clean = s.trim();
          if (clean && !seen.has(clean.toLowerCase())) {
            seen.add(clean.toLowerCase());
            units.push(clean);
          }
        }
      }
    }

    const ranked = extractRankedSentences(cleanBody, Math.max(3, Math.ceil(units.length * 0.45)));
    const topRankSet = new Set(ranked.map(r => r.text.trim().toLowerCase()));
    const keyTerms = extractKeyTermsNlp(`${title} ${cleanBody}`, 8);

    const scored = units.map((raw, idx) => {
      const text = raw.replace(/^#{1,4}\s+/, '').replace(/^[-*•]\s+/, '').trim();
      let score = 0;

      if (/^#{1,4}\s+/.test(raw)) score += 4;
      if (/^(\d+\.|[IVX]+\.)\s+/.test(text)) score += 2.5;
      if (/^\s{2,}[-*•]/.test(raw)) score -= 2.5;
      if (MAJOR_CUE_RE.test(text)) score += 2.2;
      if (MINOR_CUE_RE.test(text)) score -= 2.6;
      if (/\([^)]{4,}\)/.test(text) || /\b(1\d{3}|20\d{2})\b/.test(text)) score -= 1.0;
      if (topRankSet.has(text.toLowerCase())) score += 2.5;
      if (idx === 0) score += 1.5;

      return { text, score, idx };
    });

    const majors: string[] = [];
    const minors: string[] = [];

    scored.forEach(item => {
      if (item.score >= 1.5) {
        majors.push(item.text);
      } else {
        minors.push(item.text);
      }
    });

    if (majors.length === 0 && scored.length > 0) {
      const best = [...scored].sort((a, b) => b.score - a.score)[0];
      majors.push(best.text);
      const filteredMinors = minors.filter(m => m !== best.text);
      return { majors, minors: filteredMinors, keyTerms };
    }

    return { majors, minors, keyTerms };
  }, [title, body]);

  const hasMajorTag = tags.includes('major');
  const hasMinorTag = tags.includes('minor');

  const handleApplyOutline = () => {
    const sections: string[] = [];
    if (analysis.majors.length > 0) {
      sections.push('## MAJOR PILLARS');
      analysis.majors.forEach(m => sections.push(`- [ ] ${m}`));
    }
    if (analysis.minors.length > 0) {
      sections.push('', '## MINOR DETAILS');
      analysis.minors.forEach(m => sections.push(`  - ${m}`));
    }
    if (analysis.keyTerms.length > 0) {
      sections.push('', `Key Terms: ${analysis.keyTerms.join(', ')}`);
    }
    onApplyOutline(sections.join('\n'));
  };

  const handleTeachBack = () => {
    const noteTitle = title.trim() || copy(lang, 'Current Note Pillars', 'Pilares de esta Nota', 'Piliers de cette Note');
    const summaryContext =
      analysis.majors.length > 0
        ? `Major Pillars:\n- ${analysis.majors.join('\n- ')}\n\nFull Note:\n${body.trim()}`
        : body.trim();
    setActiveDeskSnapshot({
      activeNote: {
        id: 'active-scanner-note',
        title: noteTitle,
        body: summaryContext,
      },
    });
    summonWednesdayDrawer({
      roomTitle: noteTitle,
      mode: 'teach-back',
      prompt: 'Teach it back',
      autoSend: true,
    });
  };

  return (
    <div
      className={`mt-2 space-y-3 rounded-2xl border p-3.5 shadow-sm ${
        isDark
          ? 'border-emerald-500/30 bg-[#15221c] text-[#e6e4d8]'
          : 'border-[#45695a]/35 bg-[#f7f4ea] text-[#1c1917]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-current/15 pb-2">
        <div className="flex items-center gap-2">
          <ScanSearch size={16} className="text-[#45695a] dark:text-[#8fd0b0]" />
          <div>
            <p className="text-xs font-black">
              {copy(lang, 'Major / Minor Note Scanner', 'Escáner Mayor / Menor', 'Scanner Majeur / Mineur')}
            </p>
            <p className="text-[10px] opacity-75">
              {analysis.majors.length} {copy(lang, 'Major', 'Mayores', 'Majeurs')} · {analysis.minors.length}{' '}
              {copy(lang, 'Minor', 'Menores', 'Mineurs')} · {analysis.keyTerms.length}{' '}
              {copy(lang, 'Terms', 'Términos', 'Termes')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1 opacity-70 hover:bg-black/10 hover:opacity-100"
          aria-label="Close scanner"
        >
          <X size={14} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider opacity-75">
          <Tag size={11} /> {copy(lang, 'Track:', 'Rama:', 'Voie :')}
        </span>
        <button
          type="button"
          onClick={() => onToggleTag('major')}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
            hasMajorTag
              ? 'border-[#45695a] bg-[#45695a] text-white'
              : 'border-current/25 hover:bg-black/5'
          }`}
        >
          {hasMajorTag && <CheckCircle2 size={11} />}
          {copy(lang, 'College Major', 'Carrera Principal', 'Majeure')}
        </button>
        <button
          type="button"
          onClick={() => onToggleTag('minor')}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
            hasMinorTag
              ? 'border-[#b88635] bg-[#b88635] text-white'
              : 'border-current/25 hover:bg-black/5'
          }`}
        >
          {hasMinorTag && <CheckCircle2 size={11} />}
          {copy(lang, 'College Minor / Elective', 'Secundaria / Electiva', 'Mineure')}
        </button>
      </div>

      {!body.trim() ? (
        <p className="rounded-xl border border-current/15 p-3 text-xs opacity-75">
          {copy(
            lang,
            'Write, paste, or photo-scan some lecture notes above to automatically split Major Pillars from Minor Details.',
            'Escribe o escanea apuntes arriba para separar Pilares Mayores de Detalles Menores.',
            'Saisissez ou scannez des notes ci-dessus pour séparer les Piliers Majeurs des Détails Mineurs.'
          )}
        </p>
      ) : (
        <>
          {analysis.keyTerms.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {analysis.keyTerms.map(term => (
                <span
                  key={term}
                  className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#36594d] dark:text-[#9ad4b5]"
                >
                  #{term}
                </span>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1.5 rounded-xl border border-[#45695a]/40 bg-white/75 p-2.5 dark:bg-black/25">
              <p className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#45695a] dark:text-[#8fd0b0]">
                <Layers size={12} /> {copy(lang, 'Major Pillars (Core)', 'Pilares Mayores', 'Piliers Majeurs')}
              </p>
              <ul className="space-y-1 text-[11px] leading-snug">
                {analysis.majors.map((item, i) => (
                  <li key={i} className="rounded-lg bg-[#45695a]/10 px-2 py-1 font-semibold">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5 rounded-xl border border-[#b88635]/40 bg-white/75 p-2.5 dark:bg-black/25">
              <p className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#9c6f27] dark:text-amber-300">
                <ListTree size={12} /> {copy(lang, 'Minor Details (Support)', 'Detalles Menores', 'Détails Mineurs')}
              </p>
              {analysis.minors.length === 0 ? (
                <p className="text-[11px] opacity-65">
                  {copy(lang, 'No minor sub-details detected yet.', 'Sin detalles menores aún.', 'Aucun détail mineur détecté.')}
                </p>
              ) : (
                <ul className="space-y-1 text-[11px] leading-snug opacity-85">
                  {analysis.minors.map((item, i) => (
                    <li key={i} className="rounded-lg bg-[#b88635]/10 px-2 py-1">
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleApplyOutline}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#45695a] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-[#375548]"
            >
              <ListTree size={12} />
              {copy(lang, 'Format as Major/Minor Outline', 'Formatear Esquema', 'Mettre en Plan')}
            </button>
            <button
              type="button"
              disabled={analysis.majors.length === 0}
              onClick={() => onCreateMajorFlashcards(analysis.majors.join('. '))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#b88635] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-[#9c6f27] disabled:opacity-45"
            >
              <Sparkles size={12} />
              {copy(lang, 'Flashcards from Majors', 'Tarjetas de Mayores', 'Cartes des Majeurs')}
            </button>
            <button
              type="button"
              disabled={!body.trim()}
              onClick={handleTeachBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#45695a]/45 bg-[#ebf2ee] px-3 py-1.5 text-[11px] font-bold text-[#1f3b31] shadow-sm hover:bg-[#dfeae4] disabled:opacity-45 dark:border-emerald-400/35 dark:bg-[#243d32] dark:text-[#d9efe2]"
            >
              <GraduationCap size={13} />
              {copy(lang, 'Teach-Back to Wednesday', 'Explicar a Wednesday', 'Expliquer à Wednesday')}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
