/**
 * ============================================================================
 * CAR DESK GLANCEABLE A2UI HUD BANNER
 * Target: src/components/CarDeskA2UIBanner.tsx
 * ============================================================================
 */

import React, { useEffect, useState } from 'react';
import { Car, Navigation, Radio, Volume2, X } from 'lucide-react';
import {
  ensureTinpetBooted,
  getTinpetRuntimeSnapshot,
  subscribeTinpetRuntime,
  switchTinpetModality,
  type TinpetRuntimeSnapshot,
} from '../lib/tinpet-runtime';
import type { A2UIPayload } from '../lib/tinpet-os';
import { speakUtterance } from '../lib/voice-service';

interface CarDeskA2UIBannerProps {
  readonly externalCard?: A2UIPayload | null;
}

export const CarDeskA2UIBanner: React.FC<CarDeskA2UIBannerProps> = ({ externalCard }) => {
  const [snap, setSnap] = useState<TinpetRuntimeSnapshot>(() => getTinpetRuntimeSnapshot());
  const [activeCard, setActiveCard] = useState<A2UIPayload | null>(externalCard ?? null);

  useEffect(() => {
    let active = true;
    void ensureTinpetBooted().then(async (kernel) => {
      if (!active) return;
      setSnap(getTinpetRuntimeSnapshot());
      if (getTinpetRuntimeSnapshot().modality === 'CAR_DESK' && !externalCard) {
        const res = await kernel.dispatch('system.kernel.status', {}, 'USER_URI');
        if (active && res.ui) setActiveCard(res.ui);
      }
    });
    const unsub = subscribeTinpetRuntime((next) => {
      setSnap(next);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [externalCard]);

  useEffect(() => {
    if (externalCard) setActiveCard(externalCard);
  }, [externalCard]);

  if (snap.modality !== 'CAR_DESK') return null;

  const card: A2UIPayload = activeCard ?? {
    cardType: 'system.status',
    spoken: 'Car Desk active. Ready for voice commands.',
    glanceable: {
      headline: '2013 Audi Q5 · Car Desk',
      subline: `${snap.policy.maxDisclosedTools} voice tools · PTT safety active`,
      badge: 'CAR_DESK',
    },
  };

  const handlePrimaryAction = async () => {
    const act = card.glanceable.primaryAction;
    if (!act) return;
    const kernel = await ensureTinpetBooted();
    const res = await kernel.dispatch(act.address, act.args ?? {}, 'USER_URI', {
      confirmedByUser: true,
    });
    if (res.ui) {
      setActiveCard(res.ui);
      speakUtterance({ text: res.ui.spoken, preferMale: true });
    }
  };

  const handleQuickGpsOrStatus = async () => {
    const kernel = await ensureTinpetBooted();
    const hasGps = snap.deviceCount > 0;
    const target = hasGps ? 'device.gps_ublox.get_fix' : 'system.kernel.status';
    const res = await kernel.dispatch(target, {}, 'USER_URI');
    if (res.ui) {
      setActiveCard(res.ui);
      speakUtterance({ text: res.ui.spoken, preferMale: true });
    }
  };

  return (
    <section
      data-testid="car-desk-a2ui-hud"
      className="rounded-2xl border-2 border-[#45695a] bg-[#101815] p-4 text-[#f3f1e7] shadow-xl"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#45695a] text-white">
            <Car size={18} />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8fd0b0]">
              Car Desk HUD · {card.glanceable.badge || 'A2UI'}
            </p>
            <h2 className="text-lg font-extrabold leading-tight">{card.glanceable.headline}</h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void switchTinpetModality('POCKET_PDA')}
          className="inline-flex h-10 items-center gap-1 rounded-xl border border-white/20 px-3 text-xs font-bold text-white/90 hover:bg-white/10"
        >
          <X size={15} />
          <span>Exit Car</span>
        </button>
      </div>

      {card.glanceable.subline && (
        <p className="mt-2 text-sm font-medium text-[#d6d3c4]">{card.glanceable.subline}</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => speakUtterance({ text: card.spoken, preferMale: true })}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#45695a] px-4 text-sm font-bold text-white hover:bg-[#375548]"
        >
          <Volume2 size={17} />
          <span>Speak</span>
        </button>
        <button
          type="button"
          onClick={() => void handleQuickGpsOrStatus()}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 text-sm font-bold text-white hover:bg-white/10"
        >
          {snap.deviceCount > 0 ? <Navigation size={17} /> : <Radio size={17} />}
          <span>{snap.deviceCount > 0 ? 'GPS Fix' : 'Kernel Status'}</span>
        </button>
        {card.glanceable.primaryAction && (
          <button
            type="button"
            onClick={() => void handlePrimaryAction()}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#2f5496] px-4 text-sm font-bold text-white hover:opacity-90"
          >
            <span>{card.glanceable.primaryAction.label}</span>
          </button>
        )}
      </div>
    </section>
  );
};
