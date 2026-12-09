import { useState } from 'react';
import { Check, Copy, Download, Sparkles } from 'lucide-react';
import { buildDocumentOfflineHtml, downloadOfflineHtmlFile } from '../lib/offline-html-export';
import { a1z26Encode, atbashCipher, caesarCipher, type CipherMethod } from '../lib/wednesday-hermetic-game';

export function CipherMakerDrawer() {
  const [plaintext, setPlaintext] = useState('SEEK WISDOM DAILY');
  const [method, setMethod] = useState<CipherMethod>('caesar-3');
  const [shift, setShift] = useState(3);
  const [clueNote, setClueNote] = useState('Use the brass wheel to uncover this message.');
  const [copied, setCopied] = useState(false);

  const encoded =
    method === 'caesar-3'
      ? caesarCipher(plaintext.toUpperCase(), shift)
      : method === 'atbash'
        ? atbashCipher(plaintext.toUpperCase())
        : a1z26Encode(plaintext.toUpperCase());

  const methodTitle =
    method === 'caesar-3' ? `Caesar Shift ${shift}` : method === 'atbash' ? 'Atbash Mirror' : 'A1Z26 Number-Letter';

  const handleCopy = () => {
    void navigator.clipboard?.writeText(`${encoded}\n(${clueNote})`).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleExportHtml = () => {
    const html = buildDocumentOfflineHtml({
      eyebrow: 'The Palm Folio · Classroom Cipher Card',
      title: 'Custom Cipher Challenge',
      subtitle: clueNote,
      badgeText: methodTitle,
      sections: [
        { heading: 'Encrypted Message', body: 'Decode using the tactile Brass Decoder Wheel or pencil & paper:', codeBlock: encoded },
        { heading: 'Answer Key (Fold Back Before Handout)', body: `Plaintext: ${plaintext.toUpperCase()} · Method: ${methodTitle}` },
      ],
    });
    downloadOfflineHtmlFile('palm-folio-cipher-card.html', html);
  };

  return (
    <div className="surface-locked-ink space-y-2.5 rounded-2xl border border-[#8c6d46]/40 bg-[#f7f1e1] p-3.5 text-xs text-[#1f2f28]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#5b411d]">
          <Sparkles size={13} /> Maker’s Cipher Bench
        </span>
        <span className="rounded-full bg-[#b88635]/20 px-2 py-0.5 text-[10px] font-bold text-[#5b411d]">{methodTitle}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={plaintext}
          onChange={e => setPlaintext(e.target.value)}
          placeholder="Type secret message or study prompt…"
          className="rounded-lg border border-[#8c6d46]/45 bg-white px-2.5 py-1.5 font-mono text-xs uppercase text-[#1f2f28]"
        />
        <div className="flex items-center gap-1.5">
          <select
            value={method}
            onChange={e => setMethod(e.target.value as CipherMethod)}
            className="flex-1 rounded-lg border border-[#8c6d46]/45 bg-white px-2 py-1.5 text-xs text-[#1f2f28]"
          >
            <option value="caesar-3">Caesar Shift</option>
            <option value="atbash">Atbash Mirror</option>
            <option value="a1z26">A1Z26 Numbers</option>
          </select>
          {method === 'caesar-3' && (
            <input
              type="number"
              min={1}
              max={25}
              value={shift}
              onChange={e => setShift(Math.min(25, Math.max(1, Number(e.target.value) || 3)))}
              className="w-16 rounded-lg border border-[#8c6d46]/45 bg-white px-2 py-1.5 font-mono text-xs text-[#1f2f28]"
            />
          )}
        </div>
      </div>
      <input
        value={clueNote}
        onChange={e => setClueNote(e.target.value)}
        placeholder="Clue note for students or friends…"
        className="w-full rounded-lg border border-[#8c6d46]/45 bg-white px-2.5 py-1.5 text-xs text-[#1f2f28]"
      />
      <div className="rounded-lg bg-[#263e37] px-3 py-2 font-mono text-sm font-bold tracking-wider text-[#f7eed7]">
        {encoded || '—'}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/85 px-3 py-1 text-[11px] font-bold text-[#1f2f28]">
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy Cipher'}
        </button>
        <button type="button" onClick={handleExportHtml} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold text-white">
          <Download size={12} /> Export Printable .HTML Card
        </button>
      </div>
    </div>
  );
}
