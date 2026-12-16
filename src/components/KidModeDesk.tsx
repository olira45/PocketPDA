import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Download,
  Eraser,
  FlipHorizontal2,
  Gamepad2,
  Hand,
  Lock,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Stamp,
  Trash2,
  Trophy,
  Volume2,
} from 'lucide-react';
import { saveEducationStage, type PdaNote } from '../lib/pda-db';
import { getDailyVerse } from '../lib/bible-prayer';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import { playAppSound } from '../lib/sound-fx';
import { APP_LANG_LABELS, useI18n, type AppLang } from '../lib/i18n';
import KidGamesHub from './KidGamesHub';
import KidStorybook3D from './KidStorybook3D';
import KidShapeTracer from './KidShapeTracer';
import KidAesopFables from './KidAesopFables';
import WednesdayParlor from './WednesdayParlor';
import SymmetryMirrorStudio from './SymmetryMirrorStudio';
import BiblicalTimelineStudio from './BiblicalTimelineStudio';
import ClassicBoardGamesSuite from './ClassicBoardGamesSuite';

export interface KidModeDeskProps {
  isDark?: boolean;
  books?: unknown[];
  notes?: PdaNote[];
  onSaveToNotes?: (title: string, body: string, tags: string[]) => void;
  onExitKidMode?: () => void;
  onAskWednesday?: (prompt: string) => void;
}

type KidActivity =
  | 'home'
  | 'chalkboard'
  | 'shapes'
  | 'storybook'
  | 'aesop'
  | 'timeline'
  | 'symmetry'
  | 'boardgames'
  | 'parlor'
  | 'games';
type KindergartenBand = 'Pre-K' | 'JK (Junior K)' | 'SK (Senior K)';
const KINDERGARTEN_BAND_KEY = 'pocket-pda-kindergarten-band-v1';
type BrushKind = 'marker' | 'glow' | 'glitter' | 'eraser';
type StickerCategory = 'royalty' | 'space' | 'sports' | 'animals' | 'bible';
type CanvasBgKind = 'white' | 'chalkboard' | 'starry' | 'royal' | 'meadow' | 'coloring-ark' | 'coloring-crown';

interface PlacedSticker {
  id: string;
  glyph: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  customDataUrl?: string;
}

interface SavedArtwork {
  id: string;
  title: string;
  caption: string;
  dataUrl: string;
  createdAt: number;
}

const STUDIO_COLORS = [
  '#ffffff',
  '#f472b6',
  '#38bdf8',
  '#facc15',
  '#34d399',
  '#c084fc',
  '#fb7185',
  '#f97316',
  '#22c55e',
  '#3b82f6',
  '#ef4444',
  '#111827',
];

const STICKER_PACKS: Record<StickerCategory, { label: string; items: string[] }> = {
  royalty: { label: 'Royalty', items: ['👑', '💎', '🦄', '🦋', '🌸', '🎀', '✨', '🏰'] },
  space: { label: 'Space', items: ['🚀', '🌟', '🪐', '🛸', '🌙', '☄️', '🧑‍🚀', '🌈'] },
  sports: { label: 'Sports', items: ['🏈', '🏀', '🏆', '🥇', '⚡', '🔥', '🎯', '👟'] },
  animals: { label: 'Animals', items: ['🦁', '🐬', '🐶', '🐼', '🦅', '🐢', '🦒', '🐘'] },
  bible: { label: 'Bible', items: ['🕊️', '🐑', '⛵', '🌿', '❤️', '🎵', '📜', '☀️'] },
};

const KID_GALLERY_KEY = 'pocket-pda-kid-gallery-v1';
const CUSTOM_STAMPS_KEY = 'pocket-pda-kid-custom-stamps-v1';

const GROWNUP_GATES = [
  { question: 'What is 5 × 5 ?', answer: 25 },
  { question: 'What is 10 × 6 ?', answer: 60 },
  { question: 'What is 12 + 12 ?', answer: 24 },
  { question: 'What is 9 × 4 ?', answer: 36 },
  { question: 'What is 50 + 25 ?', answer: 75 },
  { question: 'What is 8 × 7 ?', answer: 56 },
];

export default function KidModeDesk({
  isDark = false,
  onSaveToNotes,
  onExitKidMode,
  onAskWednesday,
}: KidModeDeskProps) {
  const { lang, setLang } = useI18n();
  const [nowTime, setNowTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);
  // Restore clean Kid Mode Front Page on entry; 96% full-screen lives strictly inside Chalkboard
  const [activity, setActivity] = useState<KidActivity>('home');
  const [kindergartenBand, setKindergartenBand] = useState<KindergartenBand>(() => {
    try {
      const raw = localStorage.getItem(KINDERGARTEN_BAND_KEY);
      if (raw === 'Pre-K' || raw === 'JK (Junior K)' || raw === 'SK (Senior K)') return raw;
    } catch {}
    return 'JK (Junior K)';
  });
  const selectKindergartenBand = (band: KindergartenBand) => {
    setKindergartenBand(band);
    try {
      localStorage.setItem(KINDERGARTEN_BAND_KEY, band);
    } catch {}
    playAppSound('tap', { kidMode: true });
  };
  const [brushKind, setBrushKind] = useState<BrushKind>('marker');
  const [color, setColor] = useState('#f472b6');
  const [brushSize, setBrushSize] = useState(8);
  const [bgKind, setBgKind] = useState<CanvasBgKind>('chalkboard');
  const [stickerTab, setStickerTab] = useState<StickerCategory>('royalty');
  const [stickers, setStickers] = useState<PlacedSticker[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState<'brushes' | 'stickers' | 'gallery' | null>(null);
  const [storyCaption, setStoryCaption] = useState('');
  const [gallery, setGallery] = useState<SavedArtwork[]>(() => {
    try {
      const raw = localStorage.getItem(KID_GALLERY_KEY);
      return raw ? (JSON.parse(raw) as SavedArtwork[]) : [];
    } catch {
      return [];
    }
  });
  const [customStamps, setCustomStamps] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_STAMPS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [toastMsg, setToastMsg] = useState('');

  // Grown-up unlock state
  const [gateOpen, setGateOpen] = useState(false);
  const [gateSeed, setGateSeed] = useState(0);
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState('');
  const headerTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const undoStackRef = useRef<HTMLCanvasElement[]>([]);
  const lastTouchMsRef = useRef(0);
  const drawCfgRef = useRef({ brushKind, brushSize, color, bgKind });
  drawCfgRef.current = { brushKind, brushSize, color, bgKind };
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const dragStickerRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

  const currentGate = useMemo(() => GROWNUP_GATES[gateSeed % GROWNUP_GATES.length], [gateSeed]);
  const verse = getDailyVerse();

  const triggerExitKidMode = () => {
    stopSpeaking();
    if (onExitKidMode) {
      onExitKidMode();
    } else {
      saveEducationStage('high_school');
      window.dispatchEvent(new CustomEvent('pocket-education-stage-changed', { detail: 'high_school' }));
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(prev => (prev === msg ? '' : prev)), 2400);
  };

  const paintBackground = (ctx: CanvasRenderingContext2D, w: number, h: number, kind: CanvasBgKind) => {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    if (kind === 'chalkboard') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#162922');
      g.addColorStop(1, '#0f1f19');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (kind === 'starry') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#090d16');
      g.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 45; i++) {
        const sx = ((i * 97) % 100) * 0.01 * w;
        const sy = ((i * 53) % 100) * 0.01 * h;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3) + 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'royal') {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#fdf2f8');
      g.addColorStop(0.5, '#f3e8ff');
      g.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (kind === 'meadow') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(0.68, '#fef9c3');
      g.addColorStop(0.69, '#86efac');
      g.addColorStop(1, '#4ade80');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }

    if (kind === 'coloring-ark') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      const cx = w * 0.5;
      const cy = h * 0.58;
      [155, 135, 115].forEach(r => {
        ctx.beginPath();
        ctx.arc(cx, cy - 30, r, Math.PI, 0);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - 130, cy);
      ctx.lineTo(cx + 130, cy);
      ctx.lineTo(cx + 95, cy + 65);
      ctx.lineTo(cx - 95, cy + 65);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeRect(cx - 75, cy - 45, 150, 45);
      ctx.beginPath();
      ctx.moveTo(cx - 90, cy - 45);
      ctx.lineTo(cx, cy - 85);
      ctx.lineTo(cx + 90, cy - 45);
      ctx.closePath();
      ctx.stroke();
    } else if (kind === 'coloring-crown') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      const cx = w * 0.5;
      const cy = h * 0.52;
      ctx.beginPath();
      ctx.moveTo(cx - 120, cy + 60);
      ctx.lineTo(cx - 140, cy - 50);
      ctx.lineTo(cx - 65, cy + 5);
      ctx.lineTo(cx, cy - 85);
      ctx.lineTo(cx + 65, cy + 5);
      ctx.lineTo(cx + 140, cy - 50);
      ctx.lineTo(cx + 120, cy + 60);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  };

  useEffect(() => {
    if (activity !== 'chalkboard') return;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(300, Math.floor(rect.height));

    const prevSnap = canvas.width > 0 && canvas.height > 0 && undoStackRef.current.length > 0
      ? (() => {
          const c = document.createElement('canvas');
          c.width = canvas.width;
          c.height = canvas.height;
          c.getContext('2d')?.drawImage(canvas, 0, 0);
          return c;
        })()
      : null;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBackground(ctx, w, h, bgKind);

    if (prevSnap) {
      ctx.drawImage(prevSnap, 0, 0, w, h);
    }
  }, [activity, bgKind]);

  useEffect(() => () => stopSpeaking(), []);

  const pushUndoSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    try {
      const snap = document.createElement('canvas');
      snap.width = canvas.width;
      snap.height = canvas.height;
      const sctx = snap.getContext('2d');
      if (sctx) {
        sctx.drawImage(canvas, 0, 0);
        undoStackRef.current = [...undoStackRef.current.slice(-11), snap];
      }
    } catch {}
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const prev = undoStackRef.current.pop();
    if (ctx && prev) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(prev, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      playAppSound('tap', { kidMode: true });
    } else if (stickers.length > 0) {
      setStickers(s => s.slice(0, -1));
      playAppSound('tap', { kidMode: true });
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    pushUndoSnapshot();
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintBackground(ctx, rect.width, rect.height, bgKind);
    }
    setStickers([]);
    setSelectedStickerId(null);
    playAppSound('boing', { kidMode: true });
  };

  // Native non-passive touch + mouse drawing engine for Android WebView reliability
  useEffect(() => {
    if (activity !== 'chalkboard') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const getPt = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: clientX - r.left, y: clientY - r.top };
    };

    const strokeDotOrSegment = (from: { x: number; y: number }, to: { x: number; y: number }, isSingleDot: boolean) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { brushKind: bk, brushSize: bs, color: col, bgKind: bg } = drawCfgRef.current;
      const strokeCol = bk === 'eraser' ? (bg === 'chalkboard' ? '#13241e' : '#ffffff') : col;
      const lineW = bk === 'eraser' ? bs * 2.2 : bs;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = lineW;
      ctx.strokeStyle = strokeCol;
      ctx.fillStyle = strokeCol;

      if (bk === 'glow') {
        ctx.shadowColor = col;
        ctx.shadowBlur = bs * 1.8;
      } else {
        ctx.shadowBlur = 0;
      }

      if (isSingleDot) {
        ctx.beginPath();
        ctx.arc(to.x, to.y, Math.max(2, lineW * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }

      if (bk === 'glitter') {
        for (let i = 0; i < 4; i++) {
          const ox = (Math.random() - 0.5) * bs * 2.6;
          const oy = (Math.random() - 0.5) * bs * 2.6;
          ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#ffffff';
          ctx.beginPath();
          ctx.arc(to.x + ox, to.y + oy, 1.5 + Math.random() * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const startDraw = (clientX: number, clientY: number) => {
      setSelectedStickerId(null);
      pushUndoSnapshot();
      isDrawingRef.current = true;
      const pt = getPt(clientX, clientY);
      lastPtRef.current = pt;
      strokeDotOrSegment(pt, pt, true);
    };

    const moveDraw = (clientX: number, clientY: number) => {
      if (!isDrawingRef.current || !lastPtRef.current) return;
      const pt = getPt(clientX, clientY);
      strokeDotOrSegment(lastPtRef.current, pt, false);
      lastPtRef.current = pt;
    };

    const endDraw = () => {
      isDrawingRef.current = false;
      lastPtRef.current = null;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      const t = e.touches[0] || e.changedTouches[0];
      if (!t) return;
      startDraw(t.clientX, t.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      const t = e.touches[0] || e.changedTouches[0];
      if (!t) return;
      moveDraw(t.clientX, t.clientY);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      endDraw();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      startDraw(e.clientX, e.clientY);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      moveDraw(e.clientX, e.clientY);
    };

    const onMouseUp = () => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      endDraw();
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [activity]);

  const addSticker = (glyph: string, customDataUrl?: string) => {
    const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const next: PlacedSticker = {
      id,
      glyph,
      x: 0.45 + (Math.random() - 0.5) * 0.2,
      y: 0.45 + (Math.random() - 0.5) * 0.2,
      scale: 1,
      rotation: 0,
      customDataUrl,
    };
    setStickers(prev => [...prev, next]);
    setSelectedStickerId(id);
    playAppSound('stamp', { kidMode: true });
  };

  const handleTurnDoodleIntoStamp = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const updated = [dataUrl, ...customStamps].slice(0, 8);
    setCustomStamps(updated);
    try {
      localStorage.setItem(CUSTOM_STAMPS_KEY, JSON.stringify(updated));
    } catch {}
    addSticker('🎨', dataUrl);
    showToast('Saved drawing as a reusable sticker!');
  };

  const renderCompositeDataUrl = (): string => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return '';
    const rect = stage.getBoundingClientRect();
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return '';

    ctx.drawImage(canvas, 0, 0);
    const scaleX = out.width / Math.max(1, rect.width);
    const scaleY = out.height / Math.max(1, rect.height);

    stickers.forEach(s => {
      ctx.save();
      ctx.translate(s.x * rect.width * scaleX, s.y * rect.height * scaleY);
      ctx.rotate((s.rotation * Math.PI) / 180);
      ctx.scale(s.scale, s.scale);
      ctx.font = `${Math.round(52 * scaleX)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.glyph, 0, 0);
      ctx.restore();
    });

    if (storyCaption.trim()) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(0, out.height - 54 * scaleY, out.width, 54 * scaleY);
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold ${Math.round(18 * scaleX)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(storyCaption.trim(), out.width * 0.5, out.height - 20 * scaleY);
      ctx.restore();
    }

    return out.toDataURL('image/png');
  };

  const handleSaveToGallery = () => {
    const dataUrl = renderCompositeDataUrl();
    if (!dataUrl) return;
    const entry: SavedArtwork = {
      id: `art-${Date.now()}`,
      title: storyCaption.trim() || `Chalkboard #${gallery.length + 1}`,
      caption: storyCaption.trim(),
      dataUrl,
      createdAt: Date.now(),
    };
    const next = [entry, ...gallery].slice(0, 18);
    setGallery(next);
    try {
      localStorage.setItem(KID_GALLERY_KEY, JSON.stringify(next));
    } catch {}
    playAppSound('cheer', { kidMode: true });
    onSaveToNotes?.(`Kid Art: ${entry.title}`, entry.caption || 'Created in Kid Chalkboard Studio', ['kid-art', 'chalkboard']);
    showToast('Saved to Kid Gallery!');
  };

  const handleExportPng = () => {
    const dataUrl = renderCompositeDataUrl();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `pocket-pda-chalkboard-${Date.now()}.png`;
    a.click();
    playAppSound('save', { kidMode: true });
  };

  const handleHeaderTap = () => {
    const now = Date.now();
    if (now - headerTapRef.current.lastAt > 2000) {
      headerTapRef.current = { count: 1, lastAt: now };
    } else {
      headerTapRef.current.count += 1;
      headerTapRef.current.lastAt = now;
    }
    if (headerTapRef.current.count >= 5) {
      headerTapRef.current.count = 0;
      triggerExitKidMode();
    }
  };

  const verifyGate = () => {
    const val = Number(gateInput.trim());
    if (Number.isFinite(val) && val === currentGate.answer) {
      setGateOpen(false);
      setGateInput('');
      setGateError('');
      triggerExitKidMode();
      return;
    }
    setGateError('Not quite—try that math check again.');
  };

  const selectedSticker = stickers.find(s => s.id === selectedStickerId) || null;

  if (activity === 'shapes') {
    return <KidShapeTracer onBack={() => setActivity('home')} />;
  }

  // 1. 96%+ FULL-SCREEN CHALKBOARD & STICKER STUDIO (Strictly inside Chalkboard itself, with safe-area top padding)
  if (activity === 'chalkboard') {
    return (
      <div
        style={{ paddingTop: 'max(env(safe-area-inset-top), 14px)' }}
        className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-950 select-none"
      >
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/15 bg-slate-900 px-3 text-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playAppSound('tap', { kidMode: true });
                setActivity('home');
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold hover:bg-white/25"
            >
              <ArrowLeft size={14} /> Kid Home
            </button>
            <span className="truncate font-display text-sm font-extrabold text-amber-200">
              Chalkboard Studio
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              aria-label="Undo"
              className="rounded-full bg-white/15 p-2 hover:bg-white/25"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              onClick={handleSaveToGallery}
              aria-label="Save artwork"
              className="inline-flex items-center gap-1 rounded-full bg-pink-600 px-3 py-1.5 text-xs font-extrabold text-white"
            >
              <Save size={13} /> Save
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              aria-label="Clear canvas"
              className="rounded-full bg-white/15 p-2 text-rose-300 hover:bg-white/25"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </header>

        <div ref={stageRef} style={{ touchAction: 'none' }} className="relative flex-1 overflow-hidden">
          <canvas
            ref={canvasRef}
            style={{ touchAction: 'none', WebkitUserSelect: 'none' }}
            className="block h-full w-full touch-none cursor-crosshair"
          />

          {stickers.map(stk => {
            const isSel = stk.id === selectedStickerId;
            return (
              <div
                key={stk.id}
                onPointerDown={e => {
                  e.stopPropagation();
                  setSelectedStickerId(stk.id);
                  const stage = stageRef.current;
                  if (!stage) return;
                  const r = stage.getBoundingClientRect();
                  dragStickerRef.current = {
                    id: stk.id,
                    offsetX: e.clientX - r.left - stk.x * r.width,
                    offsetY: e.clientY - r.top - stk.y * r.height,
                  };
                  try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                }}
                onPointerMove={e => {
                  if (!dragStickerRef.current || dragStickerRef.current.id !== stk.id) return;
                  const stage = stageRef.current;
                  if (!stage) return;
                  const r = stage.getBoundingClientRect();
                  const nx = Math.max(0.05, Math.min(0.95, (e.clientX - r.left - dragStickerRef.current.offsetX) / r.width));
                  const ny = Math.max(0.05, Math.min(0.95, (e.clientY - r.top - dragStickerRef.current.offsetY) / r.height));
                  setStickers(prev => prev.map(item => (item.id === stk.id ? { ...item, x: nx, y: ny } : item)));
                }}
                onPointerUp={() => {
                  dragStickerRef.current = null;
                }}
                style={{
                  left: `${stk.x * 100}%`,
                  top: `${stk.y * 100}%`,
                  transform: `translate(-50%, -50%) scale(${stk.scale}) rotate(${stk.rotation}deg)`,
                }}
                className={`absolute touch-none cursor-grab select-none text-5xl active:cursor-grabbing ${
                  isSel ? 'rounded-2xl ring-2 ring-pink-500 ring-offset-2' : ''
                }`}
              >
                {stk.customDataUrl ? (
                  <img
                    src={stk.customDataUrl}
                    alt="Custom stamp"
                    className="h-16 w-16 rounded-xl border-2 border-white object-cover shadow-md"
                  />
                ) : (
                  stk.glyph
                )}
              </div>
            );
          })}

          {selectedSticker && (
            <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-slate-900/95 px-3 py-1 text-xs font-bold text-white shadow-lg">
              <button
                type="button"
                onClick={() =>
                  setStickers(prev =>
                    prev.map(s => (s.id === selectedSticker.id ? { ...s, scale: Math.max(0.5, s.scale - 0.2) } : s))
                  )
                }
                className="rounded-full bg-white/15 px-2 py-0.5"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() =>
                  setStickers(prev =>
                    prev.map(s => (s.id === selectedSticker.id ? { ...s, scale: Math.min(2.6, s.scale + 0.2) } : s))
                  )
                }
                className="rounded-full bg-white/15 px-2 py-0.5"
              >
                A+
              </button>
              <button
                type="button"
                onClick={() =>
                  setStickers(prev =>
                    prev.map(s => (s.id === selectedSticker.id ? { ...s, rotation: (s.rotation + 25) % 360 } : s))
                  )
                }
                className="rounded-full bg-white/15 px-2 py-0.5"
              >
                ↻
              </button>
              <button
                type="button"
                onClick={() => {
                  setStickers(prev => prev.filter(s => s.id !== selectedSticker.id));
                  setSelectedStickerId(null);
                }}
                className="rounded-full bg-rose-600 px-2 py-0.5"
              >
                ✕
              </button>
            </div>
          )}

          {toastMsg && (
            <div className="absolute left-1/2 top-12 z-30 -translate-x-1/2 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-lg">
              {toastMsg}
            </div>
          )}

          <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-full bg-slate-900/90 p-1.5 text-white shadow-xl backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setShowDrawer(d => (d === 'brushes' ? null : 'brushes'))}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${
                showDrawer === 'brushes' ? 'bg-pink-600 text-white' : 'bg-white/10'
              }`}
            >
              <Palette size={14} /> Chalk &amp; Brushes
            </button>
            <button
              type="button"
              onClick={() => setShowDrawer(d => (d === 'stickers' ? null : 'stickers'))}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${
                showDrawer === 'stickers' ? 'bg-amber-500 text-slate-950' : 'bg-white/10'
              }`}
            >
              <Stamp size={14} /> Stickers
            </button>
            <button
              type="button"
              onClick={() => setShowDrawer(d => (d === 'gallery' ? null : 'gallery'))}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${
                showDrawer === 'gallery' ? 'bg-sky-500 text-slate-950' : 'bg-white/10'
              }`}
            >
              <Sparkles size={14} /> Gallery
            </button>
          </div>

          {showDrawer === 'brushes' && (
            <div className="absolute bottom-16 left-3 right-3 z-20 max-w-md rounded-2xl border border-white/15 bg-slate-900/95 p-3 text-white shadow-2xl">
              <div className="flex flex-wrap items-center gap-1.5">
                {STUDIO_COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setColor(c);
                      if (brushKind === 'eraser') setBrushKind('marker');
                    }}
                    style={{ backgroundColor: c }}
                    className={`h-7 w-7 rounded-full border-2 ${
                      color === c && brushKind !== 'eraser' ? 'scale-110 border-white ring-2 ring-pink-500' : 'border-white/30'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'marker', label: 'Chalk / Marker' },
                    { id: 'glow', label: 'Neon Glow' },
                    { id: 'glitter', label: 'Glitter' },
                    { id: 'eraser', label: 'Eraser' },
                  ] as const
                ).map(b => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBrushKind(b.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                      brushKind === b.id ? 'bg-pink-600 text-white' : 'bg-white/10 text-white/85'
                    }`}
                  >
                    {b.id === 'eraser' && <Eraser size={12} />}
                    {b.label}
                  </button>
                ))}
                {[4, 8, 15, 24].map(sz => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setBrushSize(sz)}
                    className={`rounded-full px-2 py-1 text-xs font-bold ${
                      brushSize === sz ? 'bg-amber-400 text-slate-950' : 'bg-white/10'
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                <span className="text-[11px] font-bold uppercase opacity-70">Board:</span>
                {(
                  [
                    { id: 'chalkboard', label: 'Chalkboard' },
                    { id: 'white', label: 'Whiteboard' },
                    { id: 'royal', label: 'Royal' },
                    { id: 'starry', label: 'Starry' },
                    { id: 'meadow', label: 'Meadow' },
                    { id: 'coloring-ark', label: 'Color Ark' },
                    { id: 'coloring-crown', label: 'Color Crown' },
                  ] as const
                ).map(bg => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setBgKind(bg.id)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      bgKind === bg.id ? 'bg-emerald-500 text-slate-950' : 'bg-white/10'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {showDrawer === 'stickers' && (
            <div className="absolute bottom-16 left-3 right-3 z-20 max-w-md rounded-2xl border border-white/15 bg-slate-900/95 p-3 text-white shadow-2xl">
              <div className="flex flex-wrap gap-1">
                {(Object.keys(STICKER_PACKS) as StickerCategory[]).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStickerTab(cat)}
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      stickerTab === cat ? 'bg-amber-400 text-slate-950' : 'bg-white/10'
                    }`}
                  >
                    {STICKER_PACKS[cat].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleTurnDoodleIntoStamp}
                  className="ml-auto rounded-full bg-pink-600 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  + Make Stamp
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-8 gap-1.5">
                {STICKER_PACKS[stickerTab].items.map(glyph => (
                  <button
                    key={glyph}
                    type="button"
                    onClick={() => addSticker(glyph)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-2xl hover:bg-white/20"
                  >
                    {glyph}
                  </button>
                ))}
              </div>
              {customStamps.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 border-t border-white/10 pt-2">
                  <span className="text-[11px] font-bold opacity-75">My Stamps:</span>
                  {customStamps.map((src, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => addSticker('🎨', src)}
                      className="h-9 w-9 overflow-hidden rounded-lg border border-white/30"
                    >
                      <img src={src} alt="My stamp" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {showDrawer === 'gallery' && (
            <div className="absolute bottom-16 left-3 right-3 z-20 max-w-md rounded-2xl border border-white/15 bg-slate-900/95 p-3 text-white shadow-2xl">
              <p className="text-xs font-bold text-amber-200">Title &amp; Read-Aloud Caption</p>
              <div className="mt-1.5 flex gap-1.5">
                <input
                  type="text"
                  value={storyCaption}
                  onChange={e => setStoryCaption(e.target.value)}
                  placeholder="Write a title for your picture..."
                  className="flex-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white placeholder:text-white/50"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (storyCaption.trim()) {
                      speakUtterance({ text: storyCaption.trim(), rate: 0.92, source: 'kid-studio' });
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold"
                >
                  <Volume2 size={14} /> Read
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  <Download size={14} /> PNG
                </button>
              </div>
              {gallery.length > 0 && (
                <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
                  {gallery.map(item => (
                    <div key={item.id} className="w-24 shrink-0 rounded-xl border border-white/15 bg-white/5 p-1">
                      <img src={item.dataUrl} alt={item.title} className="h-14 w-full rounded-lg object-cover" />
                      <p className="mt-1 truncate text-[10px] font-bold">{item.title}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. KID MODE FRONT HUB + SUB-VIEWS (Storybook & 64-Bit Arcade)
  const cardSurfaceClass = isDark
    ? 'border-white/12 bg-[#16251f] text-[#eef2ee]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#223831]';

  return (
    <div
      data-testid="kid-mode-palm-shell"
      className={`flex h-[100dvh] w-full flex-col overflow-hidden ${
        isDark
          ? 'bg-gradient-to-b from-[#070e18] via-[#0a1620] to-[#081513] text-[#e8eef2]'
          : 'bg-[#f4f2ea] text-[#223831]'
      }`}
    >
      {/* Sleek Black Palm webOS Top Status Bar */}
      <header
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
        className="z-40 shrink-0 border-b border-white/10 bg-[#04070b]/95 text-[11px] font-semibold text-slate-100 backdrop-blur-md"
      >
        <div className="mx-auto flex h-9 max-w-5xl items-center justify-between gap-1.5 px-2.5 sm:px-3">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {activity !== 'home' ? (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  playAppSound('tap', { kidMode: true });
                  setActivity('home');
                }}
                className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/10 px-2 text-[10px] font-bold text-emerald-300 hover:bg-white/15"
              >
                <ArrowLeft size={11} />
                <span>Kid Home</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleHeaderTap}
                className="min-w-0 truncate text-left font-bold tracking-wide text-slate-100"
              >
                Pocket PDA · Kids (Pre-K/JK/SK)
              </button>
            )}
          </div>

          <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-bold tracking-wider text-slate-200">
            {nowTime}
          </span>

          <div className="flex shrink-0 items-center justify-end gap-1">
            <div
              role="group"
              aria-label="Language"
              className="flex shrink-0 items-center rounded-full border border-white/15 bg-white/5 p-0.5"
            >
              {(Object.keys(APP_LANG_LABELS) as AppLang[]).map(code => (
                <button
                  key={code}
                  type="button"
                  data-testid={`kid-lang-${code}`}
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setLang(code);
                  }}
                  className={`whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-extrabold transition ${
                    lang === code
                      ? 'bg-[#45695a] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {APP_LANG_LABELS[code].code}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="kid-grown-up-desk"
              onClick={() => {
                setGateOpen(true);
                setGateInput('');
                setGateError('');
              }}
              className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/35 bg-amber-500/15 px-2 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
            >
              <Lock size={10} />
              <span>Grown-Up Desk</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Palm OS Viewport Stage */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-clip pb-6">
        <div className="mx-auto max-w-4xl space-y-3 px-3 pt-3 sm:px-6">
          {/* Compact Kindergarten Band & Daily Verse Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-sm ${cardSurfaceClass}`}
          >
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold leading-tight">
                Pre-K / JK / SK Sanctuary
              </p>
              <p className="text-[10px] font-semibold opacity-70">
                Band: {kindergartenBand} · Offline Palm Desk
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['Pre-K', 'JK (Junior K)', 'SK (Senior K)'] as const).map(band => (
                <button
                  key={band}
                  type="button"
                  onClick={() => selectKindergartenBand(band)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    kindergartenBand === band
                      ? 'bg-[#45695a] text-white shadow-sm'
                      : 'border border-current/20 opacity-80 hover:opacity-100'
                  }`}
                >
                  {band}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  speakUtterance({
                    text: `${(verse as { reference?: string; ref?: string }).reference || (verse as { ref?: string }).ref || 'Daily Scripture'}. ${verse.text}`,
                    lang,
                    rate: 0.92,
                    source: 'kid-verse',
                  })
                }
                className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-extrabold text-slate-950 shadow-sm"
              >
                <Volume2 size={12} /> Daily Verse
              </button>
            </div>
          </div>

          {/* CLEAN PALM OS FRONT HUB */}
          {activity === 'home' && (
            <div className="space-y-3">
              {/* Today's Scripture + John 1:14 Hands Spark */}
              <div className={`space-y-2 rounded-2xl border p-3.5 shadow-sm ${cardSurfaceClass}`}>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Today’s Scripture · {(verse as { reference?: string; ref?: string }).reference || (verse as { ref?: string }).ref || 'Daily Scripture'}
                </p>
                <p className="font-serif text-sm font-semibold leading-relaxed">“{verse.text}”</p>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-500/30 bg-orange-500/10 px-2.5 py-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-orange-900 dark:text-orange-200">
                    <Hand size={13} className="shrink-0" />
                    John 1:14 Hands: Open palms (&quot;Word&quot;) → arm (&quot;flesh&quot;) → roof (&quot;dwelt among us&quot;)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakUtterance({
                        text: 'John chapter 1 verse 14. And the Word was made flesh, and dwelt among us, full of grace and truth!',
                        lang,
                        rate: 0.9,
                        source: 'kid-john114',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white"
                  >
                    <Volume2 size={11} /> Hear John 1:14
                  </button>
                </div>
              </div>

              {/* Clean 2-Column Compact Palm OS Card Grid */}
              <div data-testid="kid-palm-card-grid" className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('storybook');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#2a5c4b] text-white shadow-sm">
                        <BookOpen size={20} />
                      </span>
                      <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[9px] font-bold uppercase text-[#45695a] dark:text-[#8fd0b0]">
                        Stories
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">Genesis Chapter 1</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      7 Days of Creation read aloud word by word.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-[#45695a] dark:text-[#8fd0b0]">
                    Open Story →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('aesop');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500 text-xl text-slate-950 shadow-sm">
                        🦊
                      </span>
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800 dark:text-amber-300">
                        Fables
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">12 Aesop’s Fables</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      Read-aloud fables with gentle family morals.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                    Read Fables →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('timeline');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#6e5536] text-white shadow-sm">
                        <BookOpen size={20} />
                      </span>
                      <span className="rounded-full bg-[#6e5536]/15 px-2 py-0.5 text-[9px] font-bold uppercase text-[#6e5536] dark:text-amber-200">
                        Timeline
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">Biblical Timeline</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      10 bright eras from Creation to John 1:14.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-[#6e5536] dark:text-amber-200">
                    Explore Eras →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('symmetry');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#2a5766] text-white shadow-sm">
                        <FlipHorizontal2 size={20} />
                      </span>
                      <span className="rounded-full bg-cyan-600/15 px-2 py-0.5 text-[9px] font-bold uppercase text-cyan-800 dark:text-cyan-300">
                        Mirrors
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">Mirror &amp; Symmetry</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      Tap bright tiles for butterfly mirror art.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-cyan-700 dark:text-cyan-300">
                    Mirror Lab →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('boardgames');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#51326b] text-white shadow-sm">
                        <Trophy size={20} />
                      </span>
                      <span className="rounded-full bg-violet-600/15 px-2 py-0.5 text-[9px] font-bold uppercase text-violet-800 dark:text-violet-300">
                        Board
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">Kindergarten Games</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      Tic-Tac-Toe, Mancala Seeds &amp; Connect Four.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-violet-700 dark:text-violet-300">
                    Play Board →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('chalkboard');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pink-600 text-white shadow-sm">
                        <Palette size={20} />
                      </span>
                      <span className="rounded-full bg-pink-600/15 px-2 py-0.5 text-[9px] font-bold uppercase text-pink-800 dark:text-pink-300">
                        Art
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">Chalkboard Studio</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      Neon chalk, glitter, stickers &amp; coloring.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-pink-700 dark:text-pink-300">
                    Open Canvas →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('shapes');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-600 text-white shadow-sm">
                        <Sparkles size={20} />
                      </span>
                      <span className="rounded-full bg-sky-600/15 px-2 py-0.5 text-[9px] font-bold uppercase text-sky-800 dark:text-sky-300">
                        Trace
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">Shape Tracer</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      Trace dotted shapes and earn stars.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-sky-700 dark:text-sky-300">
                    Trace Shapes →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('games');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#4f3d63] text-white shadow-sm">
                        <Gamepad2 size={20} />
                      </span>
                      <span className="rounded-full bg-amber-600/15 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800 dark:text-amber-300">
                        Arcade
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">64-Bit Arcade</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      Star Galaga, Pitfall Runner &amp; Pac-Maze.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-[#4f3d63] dark:text-amber-300">
                    Play Arcade →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true });
                    setActivity('parlor');
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#2d5948] text-white shadow-sm">
                        <Compass size={20} />
                      </span>
                      <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[9px] font-bold uppercase text-[#45695a] dark:text-[#8fd0b0]">
                        Parlor
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-extrabold leading-snug">Board &amp; Parlor</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-75">
                      Chess, Battleship, Word Rack &amp; Memory.
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-extrabold text-[#45695a] dark:text-[#8fd0b0]">
                    Open Shelf →
                  </span>
                </button>
              </div>
            </div>
          )}

          {activity === 'storybook' && (
            <div className="space-y-6">
              <KidStorybook3D isDark={isDark} onAskWednesday={onAskWednesday} />
              <div className="border-t border-current/15 pt-5">
                <h3 className="mb-3 font-display text-lg font-extrabold">🦊 Aesop’s Fables (12 Stories)</h3>
                <KidAesopFables onBack={() => setActivity('home')} />
              </div>
            </div>
          )}
          {activity === 'aesop' && <KidAesopFables onBack={() => setActivity('home')} />}
          {activity === 'timeline' && (
            <BiblicalTimelineStudio educationStage="kids" onBack={() => setActivity('home')} />
          )}
          {activity === 'symmetry' && (
            <SymmetryMirrorStudio
              compactKindergarten={true}
              onNotify={showToast}
              onBack={() => setActivity('home')}
            />
          )}
          {activity === 'boardgames' && (
            <ClassicBoardGamesSuite
              initialGame="tictactoe"
              allowedGames={['tictactoe', 'mancala', 'connect4']}
              kindergartenFriendly={true}
              onBack={() => setActivity('home')}
            />
          )}
          {activity === 'parlor' && (
            <WednesdayParlor
              kidMode
              onSaveToNotes={(title, body) => onSaveToNotes?.(title, body, ['kid-parlor'])}
            />
          )}
          {activity === 'games' && <KidGamesHub isDark={isDark} />}
        </div>
      </div>

      {/* Matching Kid-Safe Palm Bottom Dock */}
      <footer className="relative z-30 flex shrink-0 flex-col items-center border-t border-emerald-400/20 bg-[#071019]/95 px-2 pt-1.5 pb-[max(0.3rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        <nav
          aria-label="Kid Palm Dock"
          className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-emerald-400/25 bg-[#071019]/92 px-2 py-1 shadow-[0_10px_30px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:gap-2 sm:px-3"
        >
          <button
            type="button"
            data-testid="kid-dock-stories"
            onClick={() => {
              stopSpeaking();
              playAppSound('tap', { kidMode: true });
              setActivity('storybook');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-0.5 text-[10px] font-bold transition ${
              activity === 'storybook' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <BookOpen size={15} />
            <span>Stories</span>
          </button>

          <button
            type="button"
            data-testid="kid-dock-fables"
            onClick={() => {
              stopSpeaking();
              playAppSound('tap', { kidMode: true });
              setActivity('aesop');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-0.5 text-[10px] font-bold transition ${
              activity === 'aesop' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Sparkles size={15} />
            <span>Fables</span>
          </button>

          <button
            type="button"
            data-testid="kid-dock-mirrors"
            onClick={() => {
              stopSpeaking();
              playAppSound('tap', { kidMode: true });
              setActivity('symmetry');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-0.5 text-[10px] font-bold transition ${
              activity === 'symmetry' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <FlipHorizontal2 size={15} />
            <span>Mirrors</span>
          </button>

          <button
            type="button"
            data-testid="kid-dock-games"
            onClick={() => {
              stopSpeaking();
              playAppSound('tap', { kidMode: true });
              setActivity('games');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-0.5 text-[10px] font-bold transition ${
              activity === 'games' || activity === 'boardgames' || activity === 'parlor'
                ? 'bg-emerald-500/25 text-emerald-300'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Gamepad2 size={15} />
            <span>Games</span>
          </button>

          <button
            type="button"
            data-testid="kid-dock-grownups"
            onClick={() => {
              setGateOpen(true);
              setGateInput('');
              setGateError('');
            }}
            className="flex flex-col items-center gap-0.5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20"
          >
            <Lock size={15} />
            <span>Grown-Ups</span>
          </button>
        </nav>

        <div className="pointer-events-auto mt-1 flex items-center justify-center">
          <button
            type="button"
            aria-label="Kid Home Gesture Bar"
            onClick={() => {
              stopSpeaking();
              playAppSound('tap', { kidMode: true });
              setActivity('home');
            }}
            className="group flex h-4 w-32 items-center justify-center rounded-full"
          >
            <span className="h-1.5 w-24 rounded-full bg-gradient-to-r from-sky-400 via-emerald-300 to-sky-400 shadow-[0_0_12px_rgba(52,211,153,0.75)] transition group-hover:w-28" />
          </button>
        </div>
      </footer>

      {gateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-slate-900 p-5 text-white shadow-2xl">
            <div className="flex items-center gap-2 text-amber-300">
              <Lock size={18} />
              <h3 className="font-display text-lg font-bold">Grown-Up Unlock</h3>
            </div>
            <p className="mt-2 text-sm opacity-90">{currentGate.question}</p>
            <input
              type="number"
              inputMode="numeric"
              value={gateInput}
              onChange={e => setGateInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') verifyGate();
              }}
              placeholder="Type answer..."
              className="mt-3 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-base font-bold text-white"
            />
            {gateError && <p className="mt-1.5 text-xs font-bold text-rose-400">{gateError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setGateOpen(false);
                  setGateSeed(s => s + 1);
                }}
                className="rounded-full border border-white/20 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={verifyGate}
                className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white"
              >
                Unlock Desk
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
