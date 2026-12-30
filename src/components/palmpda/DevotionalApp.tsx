import { useState } from 'react';
import { BookOpen, CheckCircle2, Heart } from 'lucide-react';
import type { PalmDataV2 } from '../../lib/palm-data-v2';

interface ReadingItem {
  id: string;
  hour: string;
  title: string;
  reference: string;
  text: string;
}

const READINGS: ReadingItem[] = [
  {
    id: 'morning-psalm-23',
    hour: 'Morning',
    title: 'The Lord Is My Shepherd',
    reference: 'Psalm 23:1–3',
    text: 'The Lord is my shepherd; I shall not want. He makes me lie down in green pastures. He leads me beside still waters. He restores my soul.',
  },
  {
    id: 'midday-proverbs-3',
    hour: 'Midday',
    title: 'Steady Direction',
    reference: 'Proverbs 3:5–6',
    text: 'Trust in the Lord with all your heart, and do not lean on your own understanding. In all your ways acknowledge him, and he will make straight your paths.',
  },
  {
    id: 'afternoon-matthew-11',
    hour: 'Afternoon',
    title: 'Rest for the Weary',
    reference: 'Matthew 11:28–29',
    text: 'Come to me, all who labor and are heavy laden, and I will give you rest. Take my yoke upon you, and learn from me, for I am gentle and lowly in heart.',
  },
  {
    id: 'evening-psalm-4',
    hour: 'Evening',
    title: 'Peace at Nightfall',
    reference: 'Psalm 4:8',
    text: 'In peace I will both lie down and sleep; for you alone, O Lord, make me dwell in safety.',
  },
  {
    id: 'night-john-1',
    hour: 'Night',
    title: 'Light in Darkness',
    reference: 'John 1:5',
    text: 'The light shines in the darkness, and the darkness has not overcome it.',
  },
];

interface DevotionalAppProps {
  devotional: PalmDataV2['devotional'];
  onChange: (next: PalmDataV2['devotional']) => void;
  onOpenLibrary: () => void;
}

export function DevotionalApp({ devotional, onChange, onOpenLibrary }: DevotionalAppProps) {
  const [selectedId, setSelectedId] = useState<string>(READINGS[0].id);
  const current = READINGS.find((r) => r.id === selectedId) ?? READINGS[0];
  const isRead = devotional.readIds.includes(current.id);
  const isFav = devotional.favoriteIds.includes(current.id);
  const note = devotional.notes[current.id] ?? '';

  const toggleRead = () => {
    const readIds = isRead
      ? devotional.readIds.filter((id) => id !== current.id)
      : [...devotional.readIds, current.id];
    onChange({ ...devotional, readIds });
  };

  const toggleFav = () => {
    const favoriteIds = isFav
      ? devotional.favoriteIds.filter((id) => id !== current.id)
      : [...devotional.favoriteIds, current.id];
    onChange({ ...devotional, favoriteIds });
  };

  const updateNote = (value: string) => {
    onChange({
      ...devotional,
      notes: { ...devotional.notes, [current.id]: value },
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {READINGS.map((r) => {
            const done = devotional.readIds.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  selectedId === r.id
                    ? 'bg-emerald-400 text-slate-950'
                    : done
                      ? 'border border-emerald-400/35 bg-emerald-400/10 text-emerald-200'
                      : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                }`}
              >
                {r.hour}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/85 hover:bg-white/10"
        >
          <BookOpen size={12} /> Full Bible &amp; Library
        </button>
      </div>

      <article className="space-y-4 rounded-2xl border border-white/10 bg-[#1f2530] p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              {current.hour} · {current.reference}
            </div>
            <h2 className="mt-1 text-xl font-bold text-white">{current.title}</h2>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={toggleFav}
              aria-label="Favorite reading"
              className={`rounded-full p-2 transition ${
                isFav ? 'bg-rose-500/20 text-rose-300' : 'bg-white/5 text-white/55 hover:bg-white/10'
              }`}
            >
              <Heart size={15} className={isFav ? 'fill-current' : ''} />
            </button>
            <button
              type="button"
              onClick={toggleRead}
              aria-label="Mark as read"
              className={`rounded-full p-2 transition ${
                isRead
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-white/5 text-white/55 hover:bg-white/10'
              }`}
            >
              <CheckCircle2 size={15} />
            </button>
          </div>
        </div>

        <p className="font-serif text-base leading-relaxed text-white/90">{current.text}</p>

        <div className="border-t border-white/10 pt-4">
          <label className="mb-1.5 block text-[11px] font-medium text-white/55">
            Personal Reflection Note (saved to palm_data_v2)
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => updateNote(e.target.value)}
            placeholder="Write a brief thought or prayer..."
            className="w-full resize-y rounded-xl border border-white/15 bg-[#141820] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
          />
        </div>
      </article>
    </div>
  );
}
