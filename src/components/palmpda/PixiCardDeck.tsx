import { Plus, X, type LucideIcon } from 'lucide-react';

export interface OpenCardMeta {
  id: string;
  label: string;
  desc: string;
  color: string;
  icon: LucideIcon;
}

interface PixiCardDeckProps {
  cards: OpenCardMeta[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onOpenLauncher: () => void;
}

export function PixiCardDeck({
  cards,
  activeId,
  onSelect,
  onClose,
  onOpenLauncher,
}: PixiCardDeckProps) {
  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-white">Open Cards</h2>
          <p className="text-xs text-white/55">
            {cards.length === 0
              ? 'No apps open yet. Launch one from the Suite grid.'
              : `${cards.length} active card${cards.length === 1 ? '' : 's'} — tap to resume or dismiss.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenLauncher}
          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-300"
        >
          <Plus size={13} /> Apps
        </button>
      </div>

      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-2">
        {cards.map((card) => {
          const Icon = card.icon;
          const isCurrent = activeId === card.id;
          return (
            <div
              key={card.id}
              className={`group relative flex h-64 w-52 shrink-0 snap-center flex-col justify-between overflow-hidden rounded-3xl border p-4 shadow-xl transition ${
                isCurrent
                  ? 'border-emerald-400/70 bg-[#232b38]'
                  : 'border-white/15 bg-[#1b212c] hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="truncate text-xs font-semibold text-white/90">{card.label}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose(card.id);
                  }}
                  aria-label={`Close ${card.label}`}
                  className="rounded-full bg-white/10 p-1 text-white/70 transition hover:bg-rose-500/80 hover:text-white"
                >
                  <X size={12} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onSelect(card.id)}
                className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl transition hover:bg-white/5"
              >
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-lg"
                  style={{ backgroundColor: card.color }}
                >
                  <Icon size={30} />
                </div>
                <span className="px-2 text-center text-[11px] text-white/60">{card.desc}</span>
              </button>

              <div className="text-center text-[10px] font-medium uppercase tracking-wider text-emerald-300/80">
                {isCurrent ? 'Active' : 'Tap to resume'}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onOpenLauncher}
          className="flex h-64 w-44 shrink-0 snap-center flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-white/20 bg-white/[0.03] text-white/60 transition hover:border-emerald-400/50 hover:text-emerald-200"
        >
          <Plus size={26} />
          <span className="text-xs font-medium">Open App</span>
        </button>
      </div>
    </div>
  );
}
