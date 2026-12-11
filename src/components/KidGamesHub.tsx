import { useState } from 'react';
import type { EducationStage } from '../lib/pda-db';
import KidGalaga from './KidGalaga';
import KidPitfall from './KidPitfall';
import KidPacMaze from './KidPacMaze';

export interface KidGamesHubProps {
  isDark?: boolean;
  educationStage?: EducationStage;
}

type Arcade32Game = 'galaga' | 'pitfall' | 'pacman';

export default function KidGamesHub({ isDark = false }: KidGamesHubProps) {
  const [game, setGame] = useState<Arcade32Game>('galaga');

  return (
    <div className="space-y-3">
      {/* 32-Bit Arcade Game Selector */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'galaga', label: 'Galaga', emoji: '🚀' },
            { id: 'pitfall', label: 'Pitfall', emoji: '🌴' },
            { id: 'pacman', label: 'Pac-Maze', emoji: '🟡' },
          ] as const
        ).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setGame(tab.id)}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-extrabold transition ${
              game === tab.id
                ? 'border-amber-400 bg-slate-900 text-amber-300 shadow-md'
                : isDark
                ? 'border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>{tab.emoji}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {game === 'galaga' && <KidGalaga isDark={isDark} />}
      {game === 'pitfall' && <KidPitfall isDark={isDark} />}
      {game === 'pacman' && <KidPacMaze isDark={isDark} />}
    </div>
  );
}
