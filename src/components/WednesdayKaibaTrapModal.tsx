// src/components/WednesdayKaibaTrapModal.tsx — Mark VI Colossal v6.1.2
// Pegasus Episodes 9-10 "Hi, Kaiba!" 3-Monitor Intrusion Lockout + Official Authorities Dispatcher

import React, { useEffect, useState } from 'react';
import { pegasusSentinel, type ForensicIntrusionReceipt } from '../lib/cyber-sentinel-64';
import { isGhostKaibaModeActive, setGhostKaibaModeActive } from '../lib/pacman-64-engine';
import { sharedGentlemanVoice } from '../lib/voice-service-v61';

export interface WednesdayKaibaTrapModalProps {
  readonly receipt: ForensicIntrusionReceipt;
  readonly isOwnerView?: boolean;
  readonly onDismissOwnerOnly?: () => void;
}

export const WednesdayKaibaTrapModal: React.FC<WednesdayKaibaTrapModalProps> = ({
  receipt,
  isOwnerView = true,
  onDismissOwnerOnly,
}) => {
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [ghostKaibaOn, setGhostKaibaOn] = useState<boolean>(isGhostKaibaModeActive);
  const dispatch = pegasusSentinel.buildAuthorityDispatch(receipt);

  useEffect(() => {
    void sharedGentlemanVoice.speakGentleman(
      'Hi, Kaiba. You thought every system had a back door, but you just walked into the butler honeypot. All vaults are sealed, your connection fingerprint is logged, and the proper authorities have been queued.'
    );
  }, [receipt.incidentId]);

  const handleCopyForensicPacket = async () => {
    try {
      await navigator.clipboard.writeText(dispatch.formalForensicReportText);
      setCopiedReceipt(true);
    } catch {
      setCopiedReceipt(true);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-label="W.E.D.N.E.S.D.A.Y. Active Defense Lockout — Hi, Kaiba!"
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-y-auto p-4 text-zinc-100"
      style={{ background: 'radial-gradient(circle, #1e1b18 0%, #05070b 85%)' }}
    >
      {/* 3-Monitor Pegasus "Hi, Kaiba!" Array (Episodes 9-10 Tribute) */}
      <div className="mb-5 grid w-full max-w-4xl grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[1, 2, 3].map((monitorNum) => (
          <div
            key={monitorNum}
            className="rounded-2xl border-2 border-amber-400 bg-[#090d16] px-3 py-4 text-center shadow-[0_0_32px_rgba(245,158,11,0.5)]"
          >
            <div className="mb-1.5 font-mono text-[10px] font-bold text-amber-300">
              TERMINAL MONITOR 0{monitorNum} · LOCKED
            </div>
            <div className="mb-1 text-3xl">🎩🐇✦</div>
            <div
              className="text-xl font-black tracking-wider text-amber-200"
              style={{ textShadow: '0 0 12px rgba(251, 191, 36, 0.9)' }}
            >
              &ldquo;HI, KAIBA!&rdquo;
            </div>
            <div className="mt-1 text-[11px] font-bold text-rose-300">
              Ah-ah-ah! Wrong Magic Word.
            </div>
          </div>
        ))}
      </div>

      {/* Main Lockout & Forensic Attribution Card */}
      <div className="w-full max-w-3xl rounded-2xl border-2 border-rose-500 bg-[#121624] p-5 shadow-2xl">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-rose-300">
            🚨 PEGASUS ACTIVE DEFENSE LOCKOUT · ALCATRAZ HONEYPOT SPRUNG
          </h2>
          <span className="font-mono text-xs font-bold text-amber-300">
            ID: {receipt.incidentId}
          </span>
        </div>

        <p className="mb-3.5 text-xs leading-relaxed text-zinc-200 sm:text-sm">
          <strong>W.E.D.N.E.S.D.A.Y. Steward Notice:</strong> An unauthorized intrusion attempt was detected on{' '}
          <code className="rounded bg-black/50 px-1.5 py-0.5 text-amber-200">{receipt.decoyPathAttempted}</code>.
          All real <strong>AES-256-GCM</strong> vaults have been sealed in <code>0ms</code>, this session has been
          isolated inside the digital tarpit, and a court-ready forensic attribution packet has been stamped for the
          proper authorities.
        </p>

        {/* Forensic Evidence Box */}
        <pre className="mb-4 overflow-x-auto rounded-xl border border-zinc-700 bg-[#090d16] p-3 font-mono text-[11px] text-emerald-400">
          {dispatch.formalForensicReportText}
        </pre>

        {/* Ghost Kaiba Mode (2x Permanent Red-Chase Pac-Man) */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/35 px-3 py-2.5 text-xs">
          <div className="min-w-0">
            <div className="font-bold text-rose-200">
              {ghostKaibaOn
                ? "Ghost Kaiba Mode Active: The bug isn't in the game's code—it's in your back door!"
                : 'Ghost Kaiba Mode (2x Permanent Red-Chase Pac-Man)'}
            </div>
            <div className="text-[11px] text-zinc-300">
              Forces all Pac-Man ghosts into permanent crimson chase at 2x speed with scatter disabled.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !ghostKaibaOn;
              setGhostKaibaOn(next);
              setGhostKaibaModeActive(next);
            }}
            className={`shrink-0 rounded-lg px-3 py-1.5 font-bold ${
              ghostKaibaOn
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'border border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
            }`}
          >
            {ghostKaibaOn ? 'Disable Ghost Kaiba' : 'Enable Ghost Kaiba'}
          </button>
        </div>

        {/* Owner-Only: One-Tap "Alert the Proper Authorities" Dispatch Bar */}
        {isOwnerView && (
          <div>
            <div className="mb-2.5 text-xs font-black text-amber-200">
              🛡️ OWNER DISPATCH — ALERT THE PROPER CYBERSECURITY AUTHORITIES:
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={handleCopyForensicPacket}
                className="rounded-xl border border-emerald-400 bg-emerald-500/20 px-3 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
              >
                {copiedReceipt ? '✓ Forensic Packet Copied!' : '📋 1. Copy Forensic Evidence'}
              </button>

              <a
                href={dispatch.cisaReportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-sky-400 bg-sky-500/20 px-3 py-2.5 text-center text-xs font-bold text-sky-200 hover:bg-sky-500/30"
              >
                🏛️ 2. Report to CISA (US-CERT)
              </a>

              <a
                href={dispatch.fbiIc3ReportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-amber-400 bg-amber-500/20 px-3 py-2.5 text-center text-xs font-bold text-amber-200 hover:bg-amber-500/30"
              >
                ⚖️ 3. File FBI IC3 (CFAA)
              </a>

              <a
                href={dispatch.abuseIpDbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-violet-400 bg-violet-500/20 px-3 py-2.5 text-center text-xs font-bold text-violet-200 hover:bg-violet-500/30"
              >
                🌐 4. Flag IP &amp; ISP Abuse Desk
              </a>
            </div>

            {onDismissOwnerOnly && (
              <div className="mt-4 text-right">
                <button
                  type="button"
                  onClick={onDismissOwnerOnly}
                  className="rounded-xl border border-zinc-600 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
                >
                  Return to Owner Command Deck
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
export default WednesdayKaibaTrapModal;
