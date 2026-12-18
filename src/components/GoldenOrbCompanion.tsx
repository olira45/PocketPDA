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
  const isBreathing = state === 'THINKING' || state === 'SPEAKING' || state === 'VERONICA';
  const liveScale = isBreathing ? 1 + amplitude * 0.14 + (state === 'VERONICA' ? 0.06 : 0.02) : 1;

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
          background: 'transparent',
          outline: 'none'
        }}
      >
        <span
          style={{
            position: 'relative',
            display: 'block',
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            overflow: 'hidden',
            transform: `scale(${liveScale.toFixed(3)})`,
            transition: 'transform 80ms linear',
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
                display: 'block'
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
