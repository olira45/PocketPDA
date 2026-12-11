import { useMemo, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles } from 'lucide-react';
import { playAppSound } from '../lib/sound-fx';

export interface AdultConstellationStudioProps {
  onBack: () => void;
}

type DotTier = 50 | 75 | 100;

interface StarPoint {
  num: number;
  x: number;
  y: number;
}

function generateConstellation(tier: DotTier): { title: string; points: StarPoint[] } {
  const pts: StarPoint[] = [];
  if (tier === 50) {
    // 50-Dot Celestial Astrolabe Star (5-pointed epitrochoid)
    for (let i = 0; i < 50; i++) {
      const t = (i / 50) * Math.PI * 2 - Math.PI / 2;
      const r = 30 + 10 * Math.cos(5 * t);
      pts.push({
        num: i + 1,
        x: 50 + r * Math.cos(t),
        y: 50 + r * Math.sin(t),
      });
    }
    return { title: 'Celestial Star (50 Dots)', points: pts };
  }
  if (tier === 75) {
    // 75-Dot Compass Rose
    for (let i = 0; i < 75; i++) {
      const t = (i / 75) * Math.PI * 2 - Math.PI / 2;
      const r = 27 + 13 * Math.cos(4 * t);
      pts.push({
        num: i + 1,
        x: 50 + r * Math.cos(t),
        y: 50 + r * Math.sin(t),
      });
    }
    return { title: 'Astrolabe Rose (75 Dots)', points: pts };
  }
  // 100-Dot Grand Archimedean Spiral
  for (let i = 0; i < 100; i++) {
    const frac = i / 99;
    const t = frac * Math.PI * 6 - Math.PI / 2;
    const r = 6 + frac * 36;
    pts.push({
      num: i + 1,
      x: 50 + r * Math.cos(t),
      y: 50 + r * Math.sin(t),
    });
  }
  return { title: 'Grand Spiral (100 Dots)', points: pts };
}

export default function AdultConstellationStudio({ onBack }: AdultConstellationStudioProps) {
  const [tier, setTier] = useState<DotTier>(50);
  const [connected, setConnected] = useState<number>(1);

  const constellation = useMemo(() => generateConstellation(tier), [tier]);
  const isComplete = connected >= constellation.points.length;

  const handleDotTap = (num: number) => {
    if (num === connected + 1) {
      setConnected(num);
      playAppSound(num === constellation.points.length ? 'chime' : 'tap');
    } else if (num > connected + 1) {
      playAppSound('tap');
    }
  };

  const handleTierSwitch = (next: DotTier) => {
    playAppSound('tap');
    setTier(next);
    setConnected(1);
  };

  return (
    <div
      style={{ paddingTop: 'max(env(safe-area-inset-top), 14px)' }}
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-950 text-white select-none"
    >
      {/* Slim Chalkboard-Style Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/15 bg-slate-900 px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playAppSound('tap');
              onBack();
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold hover:bg-white/25"
          >
            <ArrowLeft size={14} /> Parlor
          </button>
          <span className="truncate font-display text-sm font-bold text-amber-200">
            {constellation.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
            {connected} / {tier}
          </span>
          <button
            type="button"
            onClick={() => {
              playAppSound('tap');
              setConnected(1);
            }}
            aria-label="Reset constellation"
            className="rounded-full bg-white/15 p-2 hover:bg-white/25"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </header>

      {/* 96% Full-Screen Celestial Canvas */}
      <div className="relative flex-1 overflow-hidden bg-gradient-to-b from-[#060916] via-[#0e1530] to-[#070b1a]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" className="h-full w-full p-3">
          {/* Connected Starlight Lines */}
          {constellation.points.slice(0, Math.max(0, connected - 1)).map((pt, idx) => {
            const next = constellation.points[idx + 1];
            if (!next) return null;
            return (
              <line
                key={`line-${pt.num}`}
                x1={pt.x}
                y1={pt.y}
                x2={next.x}
                y2={next.y}
                stroke="#facc15"
                strokeWidth="0.55"
                strokeLinecap="round"
                opacity="0.9"
              />
            );
          })}

          {/* Interactive Numbered Star Nodes */}
          {constellation.points.map(pt => {
            const isLit = pt.num <= connected;
            const isNext = pt.num === connected + 1;
            const radius = tier === 100 ? 1.15 : tier === 75 ? 1.35 : 1.55;
            return (
              <g
                key={pt.num}
                onClick={() => handleDotTap(pt.num)}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isNext ? radius * 2.1 : radius * 1.4}
                  fill="transparent"
                />
                {isNext && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={radius * 1.9}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="0.35"
                    className="parlor-pulse-ring"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={radius}
                  fill={isLit ? '#facc15' : isNext ? '#38bdf8' : '#334155'}
                  stroke={isLit ? '#fef08a' : '#94a3b8'}
                  strokeWidth="0.22"
                />
                <text
                  x={pt.x}
                  y={pt.y + 0.45}
                  textAnchor="middle"
                  fontSize={tier === 100 ? '1.15' : '1.4'}
                  fontWeight="bold"
                  fill={isLit || isNext ? '#0f172a' : '#e2e8f0'}
                  pointerEvents="none"
                >
                  {pt.num}
                </text>
              </g>
            );
          })}
        </svg>

        {isComplete && (
          <div className="absolute left-1/2 top-6 z-20 -translate-x-1/2 rounded-2xl border border-amber-400/60 bg-slate-900/95 px-5 py-3 text-center shadow-2xl">
            <div className="flex items-center justify-center gap-1.5 font-display text-base font-bold text-amber-300">
              <Sparkles size={16} /> Constellation Complete!
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              All {tier} stars aligned cleanly. Switch tiers below for a deeper pattern.
            </p>
          </div>
        )}

        {/* Mode Selector INSIDE the Canvas Screen (50 / 75 / 100 Dots) */}
        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/90 p-1.5 shadow-xl backdrop-blur-sm">
          {([50, 75, 100] as const).map(n => (
            <button
              key={n}
              type="button"
              onClick={() => handleTierSwitch(n)}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                tier === n ? 'bg-amber-400 text-slate-950 shadow-sm' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {n} Dots
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
