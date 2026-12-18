import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Car,
  CloudSun,
  Compass,
  Gamepad2,
  Layers,
  Monitor,
  Navigation,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Smartphone,
  Square,
  Tv,
  Volume2,
  X,
} from 'lucide-react';
import { DIRECT_TO_GOD_PRAYERS, getCanonTotalVerses, loadBibleProgress } from '../lib/bible-prayer';
import { calculateOfflineLunarEphemeris } from '../lib/alexandria-20-pillars';
import { POETRY_ANTHOLOGY } from '../lib/wednesday-poetry';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import {
  formatLastSyncedLabel,
  loadCachedWeatherSync,
  loadSavedWeatherLocation,
  refreshWeatherSnapshot,
  type WeatherSnapshot,
} from '../lib/weather-service';
import { switchTinpetModality } from '../lib/tinpet-runtime';
import type { OSModality } from '../lib/tinpet-os';
import { AlexandriaStudioModal } from './AlexandriaStudioModal';
import { CAR_ARCADE_GAMES, CarArcadeCanvas, type CarArcadeHandle } from './CarArcadeCanvas';
import KidGamesHub from './KidGamesHub';
import { UnifiedGpsMap } from './UnifiedGpsMap';
import WednesdayParlor from './WednesdayParlor';
import { loadPdaStore, savePdaStore, toLocalDateIso } from '../lib/pda-db';
import { readZipArchive } from '../lib/zip-suite';

interface TvCatalogBook {
  readonly id: string;
  readonly slugFile?: string;
  readonly title: string;
  readonly author: string;
  readonly totalPages: number;
  readonly chapters?: number;
}

interface TvStoryChapter {
  readonly title: string;
  readonly text: string;
}

async function loadTvEpubChapters(slugFile: string): Promise<TvStoryChapter[]> {
  if (!slugFile) return [];
  const res = await fetch(`./books/${slugFile}`, { cache: 'no-store' });
  if (!res.ok) return [];
  const bytes = new Uint8Array(await res.arrayBuffer());
  const entries = await readZipArchive(bytes);
  const htmlEntries = entries
    .filter((e) => !e.isDir && /\.(xhtml|html|htm)$/i.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const preferred = htmlEntries.filter((e) => !/(^|\/)(nav|toc|cover)\b/i.test(e.name));
  const chosen = preferred.length > 0 ? preferred : htmlEntries;
  const parser = new DOMParser();
  const chapters: TvStoryChapter[] = [];
  for (let i = 0; i < chosen.length; i++) {
    const raw = new TextDecoder('utf-8', { fatal: false }).decode(chosen[i].bytes);
    const doc = parser.parseFromString(raw, 'text/html');
    const heading =
      doc.querySelector('h1, h2, h3, title')?.textContent?.replace(/\s+/g, ' ').trim() ||
      `Chapter ${chapters.length + 1}`;
    const bodyText = (doc.body?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (bodyText.length < 40) continue;
    chapters.push({
      title: heading.slice(0, 72),
      text: bodyText.slice(0, 4000),
    });
  }
  return chapters;
}

type TvActiveOverlay =
  | null
  | { readonly kind: 'prayer'; readonly index: number }
  | { readonly kind: 'storytime' }
  | { readonly kind: 'atari'; readonly gameIdx: number }
  | { readonly kind: 'parlor' }
  | { readonly kind: 'kidgames' }
  | { readonly kind: 'weather' }
  | { readonly kind: 'map' }
  | { readonly kind: 'alexandria' }
  | { readonly kind: 'exhibition' };

interface TvLaneCard {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
  readonly accent: string;
  readonly Icon: React.ElementType;
  readonly onOpen: () => void;
}

export const TvOsCockpit: React.FC = () => {
  const [laneIdx, setLaneIdx] = useState(0);
  const [cardIdx, setCardIdx] = useState(0);
  const [overlay, setOverlay] = useState<TvActiveOverlay>(null);
  const [nowClock, setNowClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  );
  const [weatherSnap, setWeatherSnap] = useState<WeatherSnapshot | null>(() => loadCachedWeatherSync());
  const [catalogBooks, setCatalogBooks] = useState<TvCatalogBook[]>([]);
  const [storyBookId, setStoryBookId] = useState<string | null>(null);
  const [storyChapters, setStoryChapters] = useState<TvStoryChapter[]>([]);
  const [storyChapterIdx, setStoryChapterIdx] = useState(0);
  const [storyPlaying, setStoryPlaying] = useState(false);
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyError, setStoryError] = useState('');
  const [exhibitIdx, setExhibitIdx] = useState(0);
  const arcadeRef = useRef<CarArcadeHandle | null>(null);

  const bibleProgress = useMemo(() => loadBibleProgress(), []);
  const canonTotal = useMemo(() => getCanonTotalVerses(bibleProgress), [bibleProgress]);
  const lunar = useMemo(() => calculateOfflineLunarEphemeris(), []);

  useEffect(() => {
    const t = window.setInterval(() => {
      setNowClock(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    }, 30_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    void fetch('./packs/books-catalog.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { books?: TvCatalogBook[] } | null) => {
        if (d?.books?.length) setCatalogBooks(d.books);
      })
      .catch(() => {});
    if (!weatherSnap && typeof navigator !== 'undefined' && navigator.onLine) {
      void refreshWeatherSnapshot(loadSavedWeatherLocation()).then((res) => {
        if (res.snapshot) setWeatherSnap(res.snapshot);
      });
    }
  }, [weatherSnap]);

  useEffect(() => {
    if (overlay?.kind !== 'exhibition') return;
    const id = window.setInterval(() => {
      setExhibitIdx((i) => i + 1);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [overlay]);

  const lanes: ReadonlyArray<{ readonly title: string; readonly cards: readonly TvLaneCard[] }> = useMemo(
    () => [
      {
        title: '1. Family Chapel & Kid Storytime',
        cards: [
          {
            id: 'chapel-prayer',
            title: 'Family Prayer & Daily Scripture',
            subtitle: `${DIRECT_TO_GOD_PRAYERS[0]?.title || 'Morning Prayer'} · Canon ${bibleProgress.completedVerses}/${canonTotal}`,
            badge: 'Chapel',
            accent: 'from-[#18382c] to-[#0f241c]',
            Icon: Sparkles,
            onOpen: () => setOverlay({ kind: 'prayer', index: 0 }),
          },
          {
            id: 'chapel-storytime',
            title: '40-Book Offline Storytime Shelf',
            subtitle: 'Read aloud & explore all 40 local EPUB volumes',
            badge: `${catalogBooks.length || 40} Books`,
            accent: 'from-[#1f3445] to-[#111e29]',
            Icon: BookOpen,
            onOpen: () => setOverlay({ kind: 'storytime' }),
          },
          {
            id: 'chapel-kidgames',
            title: 'Kid Storytime & Calm Learning',
            subtitle: 'Gentle interactive games & story challenges',
            badge: 'Family',
            accent: 'from-[#283b2e] to-[#131e17]',
            Icon: Compass,
            onOpen: () => setOverlay({ kind: 'kidgames' }),
          },
        ],
      },
      {
        title: '2. Big-Screen Atari & Board Game Night',
        cards: [
          {
            id: 'game-atari',
            title: '64-Bit Atari Living Room Arcade',
            subtitle: `${CAR_ARCADE_GAMES.map((g) => g.title).join(' · ')}`,
            badge: 'Arcade',
            accent: 'from-[#382342] to-[#1a1020]',
            Icon: Gamepad2,
            onOpen: () => setOverlay({ kind: 'atari', gameIdx: 0 }),
          },
          {
            id: 'game-parlor',
            title: 'Board Game Night (Chess, Words & Folio)',
            subtitle: 'Chess vs. Wednesday, 7-Letter Word Rack & Palm Folio',
            badge: 'Parlor',
            accent: 'from-[#2b304a] to-[#141726]',
            Icon: Sparkles,
            onOpen: () => setOverlay({ kind: 'parlor' }),
          },
        ],
      },
      {
        title: '3. Big-Screen Study & NEXRAD Radar',
        cards: [
          {
            id: 'study-weather',
            title: 'Big-Screen Weather & 7-Day Forecast',
            subtitle: weatherSnap
              ? `${Math.round(weatherSnap.current.tempF)}°F · ${weatherSnap.current.conditionLabel} · ${weatherSnap.location.name}`
              : 'Keyless Open-Meteo & NWS Forecast Wall',
            badge: 'Weather',
            accent: 'from-[#17394a] to-[#0b1d26]',
            Icon: CloudSun,
            onOpen: () => setOverlay({ kind: 'weather' }),
          },
          {
            id: 'study-map',
            title: 'Full-Screen Cartographic GPS & Radar Map',
            subtitle: 'OSM Dark street imagery + Mid-South offline vector grid',
            badge: 'Map Wall',
            accent: 'from-[#143342] to-[#0a1921]',
            Icon: Navigation,
            onOpen: () => setOverlay({ kind: 'map' }),
          },
          {
            id: 'study-alexandria',
            title: 'Alexandria 20-Pillar Study Wall',
            subtitle: 'Lexicon, *PIE Etymology, KWIC Concordance & Florilegium',
            badge: '20 Pillars',
            accent: 'from-[#42321b] to-[#1f170b]',
            Icon: Layers,
            onOpen: () => setOverlay({ kind: 'alexandria' }),
          },
        ],
      },
      {
        title: '4. Living Room Exhibition Mode',
        cards: [
          {
            id: 'exhibit-ambient',
            title: 'Ambient Scripture, Poetry & Lunar Clock',
            subtitle: `${lunar.phaseName} (${lunar.illuminationPercent}% Lit) · Serene full-screen display`,
            badge: 'Exhibit',
            accent: 'from-[#222c38] to-[#0f141a]',
            Icon: Tv,
            onOpen: () => setOverlay({ kind: 'exhibition' }),
          },
        ],
      },
    ],
    [bibleProgress.completedVerses, canonTotal, catalogBooks.length, lunar.illuminationPercent, lunar.phaseName, weatherSnap]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (overlay) {
        if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault();
          stopSpeaking();
          setOverlay(null);
        }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setLaneIdx((l) => {
          const next = Math.min(lanes.length - 1, l + 1);
          setCardIdx((c) => Math.min(lanes[next].cards.length - 1, c));
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setLaneIdx((l) => {
          const next = Math.max(0, l - 1);
          setCardIdx((c) => Math.min(lanes[next].cards.length - 1, c));
          return next;
        });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCardIdx((c) => Math.min(lanes[laneIdx].cards.length - 1, c + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCardIdx((c) => Math.max(0, c - 1));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        lanes[laneIdx]?.cards[cardIdx]?.onOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cardIdx, laneIdx, lanes, overlay]);

  const activePrayer = overlay?.kind === 'prayer' ? DIRECT_TO_GOD_PRAYERS[overlay.index % DIRECT_TO_GOD_PRAYERS.length] : null;
  const activePoem = POETRY_ANTHOLOGY[exhibitIdx % POETRY_ANTHOLOGY.length];
  const exhibitPrayer = DIRECT_TO_GOD_PRAYERS[exhibitIdx % DIRECT_TO_GOD_PRAYERS.length];

  return (
    <div
      data-testid="tv-os-cockpit"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#050910] text-slate-100 select-none"
    >
      {/* 10-Foot Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#080f18] px-8 py-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-600 text-white shadow-lg">
            <Tv size={22} />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              TV OS · 10-Foot Couch Cockpit · Mark VII
            </p>
            <h1 className="text-2xl font-black tracking-tight">Pocket PDA Living Room</h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="font-mono text-2xl font-black text-amber-300">{nowClock}</p>
            <p className="text-xs text-slate-400">
              {lunar.phaseName} · {weatherSnap ? `${Math.round(weatherSnap.current.tempF)}°F` : 'Offline Ready'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                ['SHIELD_TV_10FT', 'TV', Tv],
                ['POCKET_PDA', 'Phone', Smartphone],
                ['CAR_DESK', 'Audi', Car],
                ['POCKET_STATION_DOCK', 'Web', Monitor],
              ] as [OSModality, string, typeof Tv][]
            ).map(([mod, lbl, Icon]) => (
              <button
                key={mod}
                type="button"
                onClick={() => void switchTinpetModality(mod)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                  mod === 'SHIELD_TV_10FT'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/15'
                }`}
              >
                <Icon size={14} />
                <span>{lbl}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* 4 D-Pad Horizontal Couch Lanes */}
      <main className="flex-1 space-y-6 overflow-y-auto px-8 py-6">
        {lanes.map((lane, lIdx) => (
          <section key={lane.title} className="space-y-2.5">
            <h2
              className={`text-sm font-extrabold uppercase tracking-widest ${
                laneIdx === lIdx ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              {lane.title}
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {lane.cards.map((card, cIdx) => {
                const focused = laneIdx === lIdx && cardIdx === cIdx;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onMouseEnter={() => {
                      setLaneIdx(lIdx);
                      setCardIdx(cIdx);
                    }}
                    onClick={() => {
                      setLaneIdx(lIdx);
                      setCardIdx(cIdx);
                      card.onOpen();
                    }}
                    className={`flex min-h-[150px] w-[340px] shrink-0 flex-col justify-between rounded-3xl border bg-gradient-to-br p-5 text-left transition ${card.accent} ${
                      focused
                        ? 'scale-[1.02] border-amber-400 ring-4 ring-amber-400/50 shadow-2xl'
                        : 'border-white/15 opacity-90 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-black/35 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                        {card.badge}
                      </span>
                      <card.Icon size={24} className="text-amber-300" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-white">{card.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-300">{card.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </main>

      {/* 10-Foot Footer */}
      <footer className="flex items-center justify-between border-t border-white/10 bg-[#080f18] px-8 py-3 text-xs text-slate-400">
        <span>D-Pad: ▲ ▼ Switch Lane · ◀ ▶ Browse Cards · ENTER Open · ESC Back</span>
        <span>40 Offline EPUBs · 66-Book Bible · Keyless Weather &amp; OSM Radar</span>
      </footer>

      {/* Full-Screen TV Overlay Modal */}
      {overlay && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-[#04080e]/98 p-6 text-slate-100">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-2xl font-black text-amber-300">
              {overlay.kind === 'prayer' && 'Family Chapel & Direct-to-God Prayer'}
              {overlay.kind === 'storytime' && '40-Book Offline Storytime Shelf'}
              {overlay.kind === 'atari' && '64-Bit Atari Living Room Arcade'}
              {overlay.kind === 'parlor' && 'Wednesday Thinking Parlor'}
              {overlay.kind === 'kidgames' && 'Kid Storytime & Learning Games'}
              {overlay.kind === 'weather' && 'Big-Screen Weather & 7-Day Forecast'}
              {overlay.kind === 'map' && 'Big-Screen Cartographic GPS & Radar'}
              {overlay.kind === 'alexandria' && 'Alexandria 20-Pillar Study Wall'}
              {overlay.kind === 'exhibition' && 'Living Room Exhibition Mode'}
            </h2>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setStoryPlaying(false);
                setOverlay(null);
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/20"
            >
              <X size={18} /> Back (ESC)
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {overlay.kind === 'prayer' && activePrayer && (
              <div className="mx-auto max-w-4xl space-y-6 rounded-3xl border border-emerald-400/25 bg-[#0a1620] p-8">
                <p className="text-sm font-bold uppercase tracking-widest text-emerald-300">
                  {activePrayer.category} · {activePrayer.scriptureAnchor}
                </p>
                <h3 className="text-3xl font-black">{activePrayer.title}</h3>
                <p className="text-2xl leading-relaxed text-slate-100">{activePrayer.prayerText}</p>
                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() =>
                      speakUtterance({ text: `${activePrayer.title}. ${activePrayer.prayerText}`, preferMale: true })
                    }
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-base font-bold text-white"
                  >
                    <Volume2 size={20} /> Read Aloud
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverlay({ kind: 'prayer', index: overlay.index + 1 })}
                    className="rounded-2xl border border-white/20 bg-white/10 px-6 py-3 text-base font-bold"
                  >
                    Next Prayer →
                  </button>
                </div>
              </div>
            )}

            {overlay.kind === 'storytime' && (() => {
              const activeBook = catalogBooks.find((b) => b.id === storyBookId) ?? null;
              const activeChapter = storyChapters[storyChapterIdx] ?? null;
              const selectStoryBook = (b: TvCatalogBook) => {
                stopSpeaking();
                setStoryPlaying(false);
                setStoryBookId(b.id);
                setStoryChapters([]);
                setStoryChapterIdx(0);
                setStoryError('');
                if (!b.slugFile) {
                  setStoryError('No offline EPUB file linked for this title.');
                  return;
                }
                setStoryLoading(true);
                void loadTvEpubChapters(b.slugFile)
                  .then((chs) => {
                    setStoryChapters(chs);
                    if (chs.length === 0) {
                      setStoryError('No readable chapter text found in this offline EPUB.');
                    }
                  })
                  .catch(() => {
                    setStoryError('Could not load this offline EPUB.');
                  })
                  .finally(() => setStoryLoading(false));
              };
              const speakChapter = (idx: number) => {
                const ch = storyChapters[idx];
                if (!ch) return;
                stopSpeaking();
                setStoryPlaying(true);
                speakUtterance({ text: `${ch.title}. ${ch.text.slice(0, 3500)}`, preferMale: true });
              };
              return (
                <div className="space-y-5">
                  {activeBook && (
                    <div className="rounded-3xl border border-emerald-400/30 bg-[#0b1822] p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                            Now Reading · {storyChapters.length > 0 ? `Chapter ${storyChapterIdx + 1} of ${storyChapters.length}` : 'Loading'}
                          </p>
                          <h3 className="text-2xl font-black text-white">{activeBook.title}</h3>
                          <p className="text-sm text-slate-400">{activeBook.author}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={storyChapters.length === 0 || storyChapterIdx === 0}
                            onClick={() => {
                              const prev = Math.max(0, storyChapterIdx - 1);
                              setStoryChapterIdx(prev);
                              if (storyPlaying) speakChapter(prev);
                              else stopSpeaking();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold disabled:opacity-40"
                          >
                            <SkipBack size={16} /> Prev Ch
                          </button>
                          <button
                            type="button"
                            disabled={!activeChapter || storyLoading}
                            onClick={() => {
                              if (storyPlaying) {
                                stopSpeaking();
                                setStoryPlaying(false);
                              } else {
                                speakChapter(storyChapterIdx);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-extrabold text-white disabled:opacity-40"
                          >
                            {storyPlaying ? <Square size={15} fill="currentColor" /> : <Play size={16} />}
                            {storyPlaying ? 'Stop' : 'Play Chapter'}
                          </button>
                          <button
                            type="button"
                            disabled={storyChapters.length === 0 || storyChapterIdx >= storyChapters.length - 1}
                            onClick={() => {
                              const next = Math.min(storyChapters.length - 1, storyChapterIdx + 1);
                              setStoryChapterIdx(next);
                              if (storyPlaying) speakChapter(next);
                              else stopSpeaking();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold disabled:opacity-40"
                          >
                            Next Ch <SkipForward size={16} />
                          </button>
                        </div>
                      </div>
                      {storyLoading ? (
                        <p className="text-sm text-slate-300">Opening offline EPUB chapters…</p>
                      ) : storyError ? (
                        <p className="text-sm text-amber-300">{storyError}</p>
                      ) : activeChapter ? (
                        <div className="space-y-1.5">
                          <h4 className="text-base font-bold text-amber-200">{activeChapter.title}</h4>
                          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-black/25 p-3 text-sm leading-relaxed text-slate-200">
                            {activeChapter.text}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {catalogBooks.map((b) => (
                      <div
                        key={b.id}
                        className={`flex flex-col justify-between rounded-2xl border p-4 ${
                          storyBookId === b.id
                            ? 'border-emerald-400/60 bg-[#0e222e]'
                            : 'border-white/15 bg-[#0b1520]'
                        }`}
                      >
                        <div>
                          <h3 className="text-lg font-extrabold text-white">{b.title}</h3>
                          <p className="text-sm text-slate-400">{b.author} · {b.totalPages} pages</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectStoryBook(b)}
                          className="mt-3 inline-flex items-center gap-1.5 self-start rounded-xl bg-emerald-600/25 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-600/40"
                        >
                          <Volume2 size={14} /> {storyBookId === b.id ? 'Selected' : 'Read Chapters'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {overlay.kind === 'atari' && (
              <div className="mx-auto flex h-full max-w-4xl flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {CAR_ARCADE_GAMES.map((g, idx) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setOverlay({ kind: 'atari', gameIdx: idx })}
                      className={`rounded-xl border px-4 py-2 text-sm font-bold ${
                        overlay.gameIdx === idx
                          ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                          : 'border-white/15 bg-white/5'
                      }`}
                    >
                      {g.title}
                    </button>
                  ))}
                </div>
                <div className="min-h-[420px] flex-1">
                  <CarArcadeCanvas
                    ref={arcadeRef}
                    gameId={CAR_ARCADE_GAMES[overlay.gameIdx]?.id ?? CAR_ARCADE_GAMES[0].id}
                    difficultyB={false}
                    dprCap={1.5}
                    onScoreChange={() => {}}
                  />
                </div>
              </div>
            )}

            {overlay.kind === 'parlor' && (
              <WednesdayParlor
                activeGame="launcher"
                onSaveToNotes={(title, body) => {
                  const st = loadPdaStore();
                  const now = Date.now();
                  savePdaStore({
                    ...st,
                    notes: [
                      {
                        id: crypto.randomUUID(),
                        title,
                        body,
                        kind: 'note',
                        date: toLocalDateIso(),
                        pinned: false,
                        tags: ['tv-parlor'],
                        createdAt: now,
                        updatedAt: now,
                      },
                      ...st.notes,
                    ],
                  });
                }}
              />
            )}

            {overlay.kind === 'kidgames' && <KidGamesHub />}

            {overlay.kind === 'weather' && (
              <div className="mx-auto max-w-5xl space-y-6 rounded-3xl border border-white/15 bg-[#0a1620] p-8">
                {weatherSnap ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold uppercase tracking-widest text-emerald-300">
                          {weatherSnap.location.name} · {formatLastSyncedLabel(weatherSnap.syncedAt)}
                        </p>
                        <p className="text-6xl font-black">{Math.round(weatherSnap.current.tempF)}°F</p>
                        <p className="text-2xl text-slate-300">{weatherSnap.current.conditionLabel}</p>
                      </div>
                      <div className="space-y-1 text-right text-lg text-slate-300">
                        <p>High {Math.round(weatherSnap.current.highF)}° · Low {Math.round(weatherSnap.current.lowF)}°</p>
                        <p>Wind {weatherSnap.current.windCompass} {Math.round(weatherSnap.current.windMph)} mph</p>
                        <p>Humidity {Math.round(weatherSnap.current.humidityPct)}%</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                      {weatherSnap.daily.slice(0, 7).map((d) => (
                        <div key={d.dateIso} className="rounded-2xl border border-white/10 bg-black/30 p-3 text-center">
                          <p className="text-sm font-bold text-amber-300">{d.dayLabel}</p>
                          <p className="mt-1 text-xl font-black">{Math.round(d.highF)}° / {Math.round(d.lowF)}°</p>
                          <p className="mt-1 text-xs text-slate-400">{d.conditionLabel}</p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-xl text-slate-300">Connect briefly to sync live Open-Meteo &amp; NWS forecast.</p>
                )}
              </div>
            )}

            {overlay.kind === 'map' && (
              <div className="mx-auto h-[72vh] max-w-6xl">
                <UnifiedGpsMap className="h-full" />
              </div>
            )}

            {overlay.kind === 'alexandria' && (
              <AlexandriaStudioModal onClose={() => setOverlay(null)} />
            )}

            {overlay.kind === 'exhibition' && (
              <div className="mx-auto flex h-full max-w-5xl flex-col items-center justify-center rounded-3xl border border-amber-400/25 bg-gradient-to-b from-[#0b1622] to-[#060c12] p-12 text-center">
                <p className="font-mono text-5xl font-black text-amber-300">{nowClock}</p>
                <p className="mt-2 text-sm uppercase tracking-widest text-emerald-300">
                  {lunar.phaseName} ({lunar.illuminationPercent}% Lit) · {lunar.sabbathRhythmNote}
                </p>
                <blockquote className="mt-10 max-w-3xl text-3xl font-semibold leading-relaxed text-slate-100">
                  &ldquo;{exhibitPrayer?.prayerText}&rdquo;
                </blockquote>
                <p className="mt-4 text-base font-bold text-amber-200">
                  {exhibitPrayer?.title} · {exhibitPrayer?.scriptureAnchor}
                </p>
                {activePoem && (
                  <p className="mt-8 text-sm italic text-slate-400">
                    Classical Shelf: {activePoem.title} — {activePoem.author}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
