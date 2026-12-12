// src/components/GoldenOrbCompanion.tsx — Mark III & Mark VI Colossal (v6.1.0)
// Resting WebP Orb + Muted Thinking Loop + Live Syllable-Synced Golden Pulse Ring

import React, { useEffect, useState } from 'react';
import { sharedGentlemanVoice } from '../lib/voice-service-v61';

export type OrbVisualState = 'IDLE' | 'THINKING' | 'SPEAKING' | 'VERONICA';

export interface GoldenOrbCompanionProps {
  readonly state: OrbVisualState;
  readonly sizePx?: number;
  readonly onActivate: () => void;
  readonly onSpinWonder?: () => void;
  readonly label?: string;
}

export const GoldenOrbCompanion: React.FC<GoldenOrbCompanionProps> = ({
  state,
  sizePx = 64,
  onActivate,
  onSpinWonder,
  label = 'Summon W.E.D.N.E.S.D.A.Y.'
}) => {
  const [amplitude, setAmplitude] = useState(0);

  useEffect(() => {
    const unsubscribe = sharedGentlemanVoice.subscribeAmplitude((level) => {
      setAmplitude(level);
    });
    return unsubscribe;
  }, []);

  const showMutedLoop = state === 'THINKING' || state === 'VERONICA';
  const liveScale = 1 + amplitude * 0.22 + (state === 'VERONICA' ? 0.08 : 0);
  const glowSpread = Math.round(14 + amplitude * 34 + (state === 'VERONICA' ? 16 : 0));

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <button
        type="button"
        onClick={onActivate}
        aria-label={label}
        title={label}
        style={{
          position: 'relative',
          width: sizePx,
          height: sizePx,
          borderRadius: '50%',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          background: 'radial-gradient(circle, rgba(255,214,102,0.35) 0%, rgba(12,14,18,0) 74%)',
          outline: 'none'
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: -4,
            borderRadius: '50%',
            pointerEvents: 'none',
            transform: `scale(${liveScale.toFixed(3)})`,
            transition: 'transform 60ms linear',
            boxShadow: `0 0 ${glowSpread}px rgba(246, 196, 69, ${state === 'VERONICA' ? 0.92 : 0.62})`,
            border: `1.5px solid rgba(255, 222, 130, ${state === 'IDLE' ? 0.35 : 0.85})`
          }}
        />
        <span
          style={{
            position: 'relative',
            display: 'block',
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            overflow: 'hidden',
            WebkitMaskImage: 'radial-gradient(circle, #000 66%, transparent 100%)',
            maskImage: 'radial-gradient(circle, #000 66%, transparent 100%)'
          }}
        >
          {showMutedLoop ? (
            <video
              src="/packs/wednesday-orb/wednesday-orb-loop.webm"
              poster="/packs/wednesday-orb/wednesday-orb-512.webp"
              autoPlay
              loop
              muted
              playsInline
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            <img
              src="/packs/wednesday-orb/wednesday-orb-512.webp"
              alt="W.E.D.N.E.S.D.A.Y. Golden Orb"
              width={sizePx}
              height={sizePx}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                transform: `scale(${(1 + amplitude * 0.08).toFixed(3)})`,
                transition: 'transform 60ms linear'
              }}
            />
          )}
        </span>
      </button>

      {onSpinWonder && (
        <button
          type="button"
          onClick={onSpinWonder}
          style={{
            padding: '6px 12px',
            borderRadius: 999,
            border: '1px solid rgba(246, 196, 69, 0.45)',
            background: 'rgba(246, 196, 69, 0.12)',
            color: 'inherit',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          Spin the Orb
        </button>
      )}
    </div>
  );
};
