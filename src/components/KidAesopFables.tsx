import React, { useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Sparkles, Square, Volume2 } from 'lucide-react';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';

export interface AesopFable {
  id: string;
  number: number;
  emoji: string;
  title: string;
  story: string;
  moral: string;
  reflection: string;
}

export const AESOP_12_FABLES: readonly AesopFable[] = [
  {
    id: 'tortoise-hare',
    number: 1,
    emoji: '🐢',
    title: 'The Tortoise and the Hare',
    story:
      'A speedy Hare bragged day and night that nobody could beat him in a race. Tired of the boasting, the quiet Tortoise agreed to race. At the start, the Hare dashed far ahead and decided to take a nap under a shady tree. Meanwhile, the Tortoise walked steady step by step, never stopping, and crossed the finish line while the Hare still slept.',
    moral: 'Slow and steady wins the race—quiet consistency beats prideful rushing.',
    reflection: 'What small habit gets easier when you do just a tiny bit every day without bragging?',
  },
  {
    id: 'lion-mouse',
    number: 2,
    emoji: '🦁',
    title: 'The Lion and the Mouse',
    story:
      'A mighty Lion woke to find a tiny Mouse scurrying across his paw and nearly ate him. "Please spare me," squeaked the Mouse, "and someday I will repay you!" The Lion laughed kindly and let him go. Weeks later, hunters trapped the Lion in strong ropes. Hearing his roar, the little Mouse chewed through the knots until the great Lion walked free.',
    moral: 'No act of kindness, no matter how small, is ever wasted.',
    reflection: 'How can someone small help someone much bigger with kindness or patience today?',
  },
  {
    id: 'boy-cried-wolf',
    number: 3,
    emoji: '🐺',
    title: 'The Boy Who Cried Wolf',
    story:
      'A shepherd boy guarding sheep grew bored and yelled, "Wolf! Wolf!" just to watch the villagers run up the hill. When they arrived and saw no wolf, he laughed. He played the trick twice more. Later, a real wolf crept out of the woods—and when the boy cried out in earnest, the villagers stayed home, thinking it was another joke.',
    moral: 'Tell the truth every time, so people can trust your word when it matters most.',
    reflection: 'Why is keeping a reputation for honesty more valuable than getting a quick laugh?',
  },
  {
    id: 'ant-grasshopper',
    number: 4,
    emoji: '🐜',
    title: 'The Ant and the Grasshopper',
    story:
      'All summer long, a bright green Grasshopper fiddled and sang in the warm sun while watching a line of Ants haul heavy grains of wheat underground. "Why work so hard?" asked the Grasshopper. "Come sing with me!" The Ants smiled and kept storing food for winter. When snow covered the fields, the Grasshopper had an empty cupboard while the Ants shared a warm, prepared home.',
    moral: 'Work faithfully in the time of plenty so you are ready for hard seasons ahead.',
    reflection: 'What can we prepare ahead of time—like laying out clothes or tidying up—before tomorrow starts?',
  },
  {
    id: 'fox-grapes',
    number: 5,
    emoji: '🍇',
    title: 'The Fox and the Grapes',
    story:
      'On a hot afternoon, a hungry Fox spotted a cluster of plump purple grapes hanging from a high trellis. He backed up, leaped high, and snapped at the air—falling short every single time. At last, panting and tired, he walked away with his nose in the air: "Those grapes were probably sour anyway!"',
    moral: 'Do not pretend something is bad just because it takes hard work to reach.',
    reflection: 'When something feels tricky at first, how can we practice instead of quitting?',
  },
  {
    id: 'crow-pitcher',
    number: 6,
    emoji: '🐦',
    title: 'The Crow and the Pitcher',
    story:
      'A thirsty Crow found a tall stone pitcher with a little water gleaming at the very bottom, too low for his beak to reach. Instead of tipping the heavy jar and spilling it, he noticed smooth pebbles on the ground. One by one, he dropped pebbles into the pitcher—watching the water rise higher and higher until he could drink cleanly.',
    moral: 'Patient thinking and small steady steps can solve problems brute force cannot.',
    reflection: 'Think of a tough puzzle: what happens when you solve it one pebble at a time?',
  },
  {
    id: 'town-country-mouse',
    number: 7,
    emoji: '🏡',
    title: 'The Town Mouse and the Country Mouse',
    story:
      'A Town Mouse visited his cousin in the quiet countryside and found the simple meal of barley and berries rather plain. So he invited the Country Mouse back to a grand city mansion full of cakes and cheese. Yet every time they nibbled a crumb, barking hounds and stomping boots chased them into a dark crack. "Keep your fancy feasts," said the Country Mouse, "I prefer plain bread in peace!"',
    moral: 'A peaceful home with simple food is richer than luxury full of fear.',
    reflection: 'What makes a home feel calm and safe even without fancy things?',
  },
  {
    id: 'dog-shadow',
    number: 8,
    emoji: '🐕',
    title: 'The Dog and His Shadow',
    story:
      'Holding a fine meaty bone in his jaws, a Dog trotted across a wooden footbridge over a clear stream. Glancing down into the water, he saw his own reflection holding an identical bone—only it looked bigger to his greedy eyes! Dropping his own bone to bark and snatch the shadow bone, he watched both vanish beneath the ripples.',
    moral: 'Be grateful for what you have; greed often costs us our true blessings.',
    reflection: 'Why does saying "thank you" protect us from wanting what does not belong to us?',
  },
  {
    id: 'belling-cat',
    number: 9,
    emoji: '🔔',
    title: 'Belling the Cat',
    story:
      'The mice held a solemn council to decide how to stay safe from the silent house Cat. A clever young mouse stood up and cheered, "Tie a tiny brass bell around the Cat’s neck so we always hear her coming!" Everyone clapped—until an old wise mouse quietly asked, "A wonderful plan! Now… who among us will volunteer to put the bell on the Cat?" The hall grew silent.',
    moral: 'Good ideas are easy to talk about, but true wisdom asks how to carry them out safely.',
    reflection: 'Before cheering for a big plan, what should we check about the first practical step?',
  },
  {
    id: 'honest-woodcutter',
    number: 10,
    emoji: '🪓',
    title: 'The Honest Woodcutter',
    story:
      'While chopping firewood near a deep river, a poor woodcutter’s iron axe slipped from his hands and sank. Seeing his tears, a bright angel of the river rose holding an axe of solid gold. "Is this yours?" "No," said the woodcutter honestly. Next came an axe of gleaming silver. "Not mine either." Finally appeared his old rusty iron axe. "Yes, thank you!" Delighted by his honesty, the angel gave him all three.',
    moral: 'Honesty shines brighter than gold and earns lasting honor.',
    reflection: 'Why is telling the truth important even when nobody is keeping score?',
  },
  {
    id: 'wind-sun',
    number: 11,
    emoji: '☀️',
    title: 'The North Wind and the Sun',
    story:
      'The blustery North Wind and the warm Sun argued over who was stronger, agreeing to test their strength on a traveler wearing a thick wool coat. First the Wind blew icy gales—the harder he howled, the tighter the traveler wrapped his coat around his shoulders. Then the Sun smiled gently down with golden warmth, and soon the traveler happily took off his coat.',
    moral: 'Gentle warmth and patience persuade far better than harsh force.',
    reflection: 'Remember a time someone used a calm voice instead of shouting—how did it help?',
  },
  {
    id: 'bundle-sticks',
    number: 12,
    emoji: '🪵',
    title: 'The Bundle of Sticks',
    story:
      'A father noticed his children quarreling every morning, so he tied a thick bundle of slender sticks together with twine and asked each child to break it across their knee. None of them could budge the bundle. Then he untied the string and handed each child one single stick—which snapped in a moment. "Stick together in love," he smiled, "and no trouble can break you."',
    moral: 'Union and kindness among family and friends give strength that lasts.',
    reflection: 'How can brothers, sisters, and friends act like a strong tied bundle today?',
  },
];

export const KidAesopFables: React.FC<{
  onBack: () => void;
}> = ({ onBack }) => {
  const [idx, setIdx] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  const fable = AESOP_12_FABLES[idx];

  const handleReadAloud = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakUtterance({
      text: `${fable.title}. ${fable.story} Moral of the story: ${fable.moral}`,
      lang: 'en',
      rate: 0.96,
      pitch: 1.0,
      preferMale: true,
      source: 'wednesday',
      onEnd: () => setSpeaking(false),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3.5 py-1.5 text-xs font-bold hover:bg-black/5"
        >
          <ChevronLeft size={14} /> Back to Kid Home
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleReadAloud}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white shadow ${
              speaking ? 'bg-rose-600' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {speaking ? <Square size={12} fill="currentColor" /> : <Volume2 size={14} />}
            {speaking ? 'Stop Reading' : 'Read Aloud'}
          </button>
        </div>
      </div>

      {/* Horizontal Selector Strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {AESOP_12_FABLES.map((item, i) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              stopSpeaking();
              setSpeaking(false);
              setIdx(i);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition ${
              idx === i
                ? 'border-amber-500 bg-amber-500 text-slate-950 shadow'
                : 'border-current/15 bg-white/80 hover:bg-white dark:bg-white/5'
            }`}
          >
            <span>{item.emoji}</span>
            <span>#{item.number} {item.title.replace(/^The /, '')}</span>
          </button>
        ))}
      </div>

      {/* Main Story Scroll Card */}
      <div className="rounded-3xl border-2 border-amber-500/35 bg-[#fffdf6] p-5 text-[#22322b] shadow-md dark:bg-slate-900/75 dark:text-amber-50">
        <div className="flex items-center justify-between gap-2 border-b border-current/10 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="text-3xl">{fable.emoji}</span>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Aesop’s Fables · Story {fable.number} of {AESOP_12_FABLES.length}
              </p>
              <h2 className="font-display text-xl font-extrabold">{fable.title}</h2>
            </div>
          </div>
          <BookOpen size={18} className="opacity-50" />
        </div>

        <p className="mt-4 font-serif text-base leading-relaxed">{fable.story}</p>

        {/* Moral of the Story */}
        <div className="mt-5 rounded-2xl border border-emerald-600/30 bg-emerald-600/10 p-4">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <Sparkles size={13} /> Moral of the Story
          </p>
          <p className="mt-1 text-sm font-bold leading-snug">{fable.moral}</p>
        </div>

        {/* Gentle Reflection Question */}
        <div className="mt-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
          <p className="font-bold text-amber-800 dark:text-amber-200">Talk About It Together:</p>
          <p className="mt-0.5 leading-relaxed opacity-90">{fable.reflection}</p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => {
              stopSpeaking();
              setSpeaking(false);
              setIdx(i => Math.max(0, i - 1));
            }}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-4 py-1.5 text-xs font-bold disabled:opacity-40"
          >
            <ChevronLeft size={14} /> Previous Fable
          </button>
          <button
            type="button"
            disabled={idx === AESOP_12_FABLES.length - 1}
            onClick={() => {
              stopSpeaking();
              setSpeaking(false);
              setIdx(i => Math.min(AESOP_12_FABLES.length - 1, i + 1));
            }}
            className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-4 py-1.5 text-xs font-extrabold text-slate-950 disabled:opacity-40"
          >
            Next Fable <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default KidAesopFables;
