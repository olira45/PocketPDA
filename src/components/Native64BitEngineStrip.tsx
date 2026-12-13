import React from 'react';

export const PARLOR_GAME_COUNT = 6 as const;
export const PARLOR_6_GAMES = [
  { id: 'chess', title: 'Chess vs. Wednesday', engine: 'Classic Board' },
  { id: 'words', title: '7-Letter Word Rack', engine: 'Offline Lexicon' },
  { id: 'poetry', title: 'Poetry Parlor', engine: '24 Classics' },
  { id: 'palm', title: 'The Palm Folio', engine: '21 Seals' },
  { id: 'memory', title: 'Memory Pulse', engine: '4-Pad Acoustic' },
  { id: 'arcade', title: 'Arcade Parlor', engine: '25 Classics' },
] as const;

export const Native64BitEngineStrip: React.FC<{
  subsystem?: string;
  lookupMs?: number;
  ramMb?: number;
  compact?: boolean;
}> = () => null;
