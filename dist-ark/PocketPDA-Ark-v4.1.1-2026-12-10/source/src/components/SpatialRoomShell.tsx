import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { registerSpatialRoom, summonWednesdayDrawer } from '../lib/wednesday-desk';

export interface SpatialRoomShellProps {
  breadcrumbs: string[];
  title: string;
  subtitle?: string;
  backLabel?: string;
  onBack: () => void;
  rightActions?: ReactNode;
  children: ReactNode;
  zIndexClass?: string;
  contentClassName?: string;
  fixedHeightBody?: boolean;
  hideWednesdaySummon?: boolean;
}

/**
 * Full-screen spatial room shell with GPU-only 200ms doorway glide,
 * `overflow: clip` outer frame (preserving nested position: sticky),
 * spacious 2-row header with docked Ask Wednesday summon pill, and
 * automatic hiding of the bottom-right floating bubble so bottom
 * action buttons (Save / Unseal) are never covered.
 */
export function SpatialRoomShell({
  breadcrumbs,
  title,
  subtitle,
  backLabel = 'Home',
  onBack,
  rightActions,
  children,
  zIndexClass = 'z-40',
  contentClassName = 'mx-auto w-full max-w-5xl px-3.5 py-4 sm:px-6 sm:py-5',
  fixedHeightBody = false,
  hideWednesdaySummon = false,
}: SpatialRoomShellProps) {
  const { isDark } = useTheme();
  const { lang } = useI18n();
  const backBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('tv-mode')) {
      window.setTimeout(() => backBtnRef.current?.focus({ preventScroll: true }), 40);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onBack();
        return;
      }
      if (e.key === 'Backspace') {
        const el = e.target as HTMLElement | null;
        const tag = el?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select' && !el?.isContentEditable) {
          e.preventDefault();
          onBack();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  useEffect(() => {
    return registerSpatialRoom(title);
  }, [title]);

  const isOwnWednesdayRoom = /\b(wednesday\s*\/\s*(study|estudio|étude)|study companion|compañero de estudio|compagnon d'étude)\b/i.test(
    `${title} ${breadcrumbs.join(' ')}`
  );
  const isGameRoom = /\b(palm folio|parlor|sala de pensamiento|salon de réflexion|chess|word rack|poetry|hermetic|ajedrez|échecs)\b/i.test(
    `${title} ${breadcrumbs.join(' ')}`
  );
  const showDockedWednesday = !hideWednesdaySummon && !isOwnWednesdayRoom;

  const askLabel =
    lang === 'es' ? 'Preguntar a Wednesday' : lang === 'fr' ? 'Demander à Wednesday' : 'Ask Wednesday';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`room-glide-enter fixed inset-0 ${zIndexClass} flex flex-col overflow-x-clip ${
        isDark ? 'bg-[#15201b] text-[#e6e4d8]' : 'bg-[#f6f4ec] text-[#263e37]'
      }`}
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      <header
        className={`shrink-0 border-b backdrop-blur-sm ${
          isDark ? 'border-white/12 bg-[#1a2822]/95' : 'border-[#e3e0d3] bg-[#fffdf7]/95'
        }`}
      >
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            <button
              ref={backBtnRef}
              type="button"
              onClick={onBack}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition hover:bg-black/5 ${
                isDark ? 'border-white/20 bg-white/5 text-[#e6e4d8]' : 'border-[#d6d1be] bg-[#f8f6ee] text-[#263e37]'
              }`}
            >
              <ArrowLeft size={14} />
              <span>{backLabel}</span>
            </button>

            <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
              {rightActions}
              {showDockedWednesday && (
                <button
                  type="button"
                  data-testid="docked-ask-wednesday-pill"
                  onClick={() =>
                    summonWednesdayDrawer({
                      roomTitle: title,
                      mode: isGameRoom ? 'nudge' : 'ask',
                    })
                  }
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    isDark
                      ? 'border-emerald-400/35 bg-[#243d32] text-[#d9efe2] hover:bg-[#2c4b3d]'
                      : 'border-[#45695a]/40 bg-[#ebf2ee] text-[#1f3b31] hover:bg-[#dfeae4]'
                  }`}
                >
                  <Sparkles size={13} />
                  <span className="hidden sm:inline">{askLabel}</span>
                  <span className="sm:hidden">Wednesday</span>
                </button>
              )}
            </div>
          </div>

          <div className="min-w-0">
            {breadcrumbs.length > 0 && (
              <nav
                aria-label="Breadcrumb"
                className={`mb-0.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${isDark ? 'text-[#b8cabe]' : 'text-[#52685d]'}`}
              >
                {breadcrumbs.map((crumb, idx) => (
                  <span key={`${crumb}-${idx}`} className="inline-flex items-center gap-1">
                    {idx > 0 && <ChevronRight size={10} className="opacity-60" />}
                    <span>{crumb}</span>
                  </span>
                ))}
              </nav>
            )}
            <h1 className={`font-display text-lg font-bold leading-snug sm:text-xl ${isDark ? 'text-[#f5f3ea]' : 'text-[#1c312a]'}`}>{title}</h1>
            {subtitle && <p className={`mt-0.5 line-clamp-2 text-xs leading-snug ${isDark ? 'text-[#c3d3c8]' : 'text-[#4d6258]'}`}>{subtitle}</p>}
          </div>
        </div>
      </header>

      {fixedHeightBody ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-x-clip">{children}</div>
      ) : (
        <div className="flex-1 overflow-y-auto overflow-x-clip">
          <div className="pb-16">
            <div className={contentClassName}>{children}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export interface SlideOutClosetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Slide-out Side Closet rendered above the floating bubble (z-[60])
 * so secondary tools never crowd the main room canvas or get blocked.
 */
export function SlideOutCloset({ open, title, subtitle, onClose, children }: SlideOutClosetProps) {
  const { isDark } = useTheme();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-black/45" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={e => e.stopPropagation()}
        className={`closet-slide-in flex h-full w-[min(92vw,390px)] flex-col overflow-x-clip border-l shadow-2xl ${
          isDark
            ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
            : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'
        }`}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-current/12 px-4 py-3">
          <div className="min-w-0">
            <h2 className="font-display text-base leading-tight">{title}</h2>
            {subtitle && <p className="text-[11px] opacity-70">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-xs font-semibold hover:bg-black/5"
          >
            <X size={14} /> Done
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-clip p-4 pb-12 text-xs">{children}</div>
      </aside>
    </div>
  );
}
