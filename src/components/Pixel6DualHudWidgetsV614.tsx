// src/components/Pixel6DualHudWidgetsV615.tsx — Mark VI: Colossal v6.1.5
// Live In-App Showcase for Dual Auto-Sensing Google Pixel 6 Dark-Glass Cockpit HUD Widgets

import React, { useMemo, useState } from 'react';
import { triggerDoorKnockHapticAndSpring } from '../lib/door-physics-asmr';

export interface Pixel6DualHudProps {
  readonly nextTaskTitle?: string;
  readonly palmSolved?: number;
  readonly onOpenDoor: (doorId: string) => void;
  readonly onTriggerBaritoneVoice: () => void;
}

export const Pixel6DualHudWidgetsV615: React.FC<Pixel6DualHudProps> = ({
  nextTaskTitle,
  palmSolved = 0,
  onOpenDoor,
  onTriggerBaritoneVoice,
}) => {
  const [gridMode, setGridMode] = useState<'4x6_PAGE_2' | '4x5_PAGE_1'>('4x6_PAGE_2');
  const [agendaItems, setAgendaItems] = useState(() => [
    {
      id: 'a1',
      time: 'NOW',
      title: nextTaskTitle || 'Sunday Worship & Direct-to-God Scripture Rhythm',
      done: false,
    },
    { id: 'a2', time: 'DESK', title: '2013 Audi Q5 2.0T Cockpit & Vitals Ready', done: false },
    { id: 'a3', time: '16-BIT', title: 'Parlor Cabinet: All 25 Cartridges · 110ms Hop Lock', done: true },
  ]);

  const weekStrip = useMemo(() => {
    const now = new Date();
    const dayIdx = now.getDay();
    const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    return labels.map((lbl, idx) => {
      const d = new Date(now);
      d.setDate(now.getDate() - dayIdx + idx);
      return { day: lbl, date: d.getDate(), active: idx === dayIdx };
    });
  }, []);

  const dateHeader = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  const handleDoorTap = (doorId: string) => {
    triggerDoorKnockHapticAndSpring('DOOR_OPEN');
    onOpenDoor(doorId);
  };

  const toggleAgenda = (id: string) => {
    triggerDoorKnockHapticAndSpring('SOFT_TICK');
    setAgendaItems((prev) => prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  };

  return (
    <div
      data-testid="pixel6-dual-hud-showcase"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        maxWidth: '460px',
        margin: '0 auto',
        padding: '12px',
        borderRadius: '22px',
        background: '#05070B',
        color: '#F4F4F5',
        border: '1px solid rgba(245, 158, 11, 0.35)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
        <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.08em', color: '#FBBF24' }}>
          📱 GOOGLE PIXEL 6 HOME WIDGETS PREVIEW (2 NATIVE HUDS)
        </span>
        <span style={{ fontSize: '10px', color: '#34D399', fontFamily: 'monospace', fontWeight: 700 }}>
          v6.1.5 · AUTO-SENSING
        </span>
      </div>

      {/* WIDGET A: W.E.D.N.E.S.D.A.Y. COMPANION HUD (4x2) */}
      <section
        aria-label="Widget A: W.E.D.N.E.S.D.A.Y. Companion HUD (4x2)"
        style={{
          background: 'linear-gradient(160deg, #111622 0%, #090C14 100%)',
          border: '1px solid rgba(245, 158, 11, 0.55)',
          borderRadius: '20px',
          padding: '13px',
          boxShadow: '0 12px 28px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.12)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '9px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '9999px',
                background: 'radial-gradient(circle, #FBBF24 0%, #92400E 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '13px',
              }}
            >
              ✦
            </span>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#FDE68A', letterSpacing: '0.04em' }}>
                W.E.D.N.E.S.D.A.Y. · 4×2 COMPANION HUD
              </div>
              <div style={{ fontSize: '11px', color: '#34D399', fontWeight: 600 }}>
                86 Books · 25 Games · 21 Rooms · {palmSolved}/21 Seals
              </div>
            </div>
          </div>
          <span
            style={{
              padding: '3px 8px',
              borderRadius: '9999px',
              background: 'rgba(245, 158, 11, 0.16)',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              color: '#FEF08A',
              fontSize: '10px',
              fontWeight: 700,
            }}
          >
            0ms OFFLINE
          </span>
        </div>

        <div
          style={{
            padding: '9px 11px',
            borderRadius: '13px',
            background: 'rgba(20, 24, 36, 0.92)',
            borderLeft: '3px solid #F59E0B',
            marginBottom: '10px',
          }}
        >
          <div style={{ fontSize: '12px', color: '#F4F4F5', lineHeight: 1.4 }}>
            &ldquo;Ask and it will be given to you; seek and you will find; <strong>knock and the door will be opened to you.</strong>&rdquo;
          </div>
          <div style={{ fontSize: '10px', color: '#FBBF24', fontWeight: 700, marginTop: '3px' }}>
            MATTHEW 7:7 · TAP ANY DOOR TO OPEN
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '7px' }}>
          {[
            { id: 'VOICE_ASK', icon: '🎙️', label: 'Ask / Talk', accent: '#F59E0B' },
            { id: 'BIBLE_CHAPEL', icon: '✝️', label: 'Bible (66)', accent: '#38BDF8' },
            { id: 'QUICK_NOTE', icon: '✒️', label: 'Quick Note', accent: '#34D399' },
            { id: 'AUDI_Q5_DESK', icon: '🚗', label: 'Q5 Desk', accent: '#F87171' },
          ].map((door) => (
            <button
              key={door.id}
              type="button"
              onClick={() => (door.id === 'VOICE_ASK' ? onTriggerBaritoneVoice() : handleDoorTap(door.id))}
              style={{
                padding: '8px 4px',
                borderRadius: '11px',
                border: `1px solid ${door.accent}66`,
                background: 'linear-gradient(180deg, #1E2436 0%, #121622 100%)',
                color: '#F4F4F5',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
              }}
            >
              <span style={{ fontSize: '15px' }}>{door.icon}</span>
              <span>{door.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* WIDGET B: FULL-PAGE BRIEFING HUD (4x6 / 4x5 Auto-Sensing) */}
      <section
        aria-label="Widget B: Full-Page Worship & Organization Briefing HUD"
        style={{
          background: 'linear-gradient(165deg, #0F1420 0%, #07090F 100%)',
          border: '1.5px solid rgba(217, 119, 6, 0.6)',
          borderRadius: '22px',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          boxShadow: '0 18px 40px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.14)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#FEF08A' }}>
              {dateHeader} · Offline HUD
            </div>
            <div style={{ fontSize: '11px', color: '#A1A1AA' }}>
              Full-Page Briefing · Worship, Calendar &amp; 4 Wings
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGridMode((m) => (m === '4x6_PAGE_2' ? '4x5_PAGE_1' : '4x6_PAGE_2'))}
            style={{
              padding: '4px 9px',
              borderRadius: '9999px',
              border: '1px solid #3F3F46',
              background: '#18181B',
              color: '#FDE68A',
              fontSize: '10px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {gridMode === '4x6_PAGE_2' ? '4×6 Full Page' : '4×5 Page 1'}
          </button>
        </div>

        <div
          style={{
            padding: '11px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, rgba(120, 53, 15, 0.35) 0%, rgba(17, 24, 39, 0.9) 100%)',
            border: '1px solid rgba(251, 191, 36, 0.4)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
            <span style={{ fontSize: '10px', fontWeight: 800, color: '#FBBF24' }}>
              ✝️ VERSE OF THE DAY · MATTHEW 7:7
            </span>
            <button
              type="button"
              onClick={() => handleDoorTap('STILLNESS_CHAPEL')}
              style={{
                padding: '3px 8px',
                borderRadius: '9999px',
                border: '1px solid #34D399',
                background: 'rgba(16, 185, 129, 0.18)',
                color: '#6EE7B7',
                fontSize: '10px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🕊️ Stillness
            </button>
          </div>
          <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.45, color: '#F4F4F5' }}>
            &ldquo;Ask, and it shall be given you; seek, and ye shall find; knock, and it shall be opened unto you.&rdquo;
          </p>
        </div>

        <div
          style={{
            padding: '11px',
            borderRadius: '14px',
            background: '#121622',
            border: '1px solid #27272A',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '10px', fontWeight: 800, color: '#38BDF8' }}>
              📅 7-DAY CALENDAR &amp; TODAY&apos;S LEDGER
            </span>
            <span style={{ fontSize: '10px', color: '#34D399', fontFamily: 'monospace' }}>
              LIVE OFFLINE
            </span>
          </div>

          {gridMode === '4x6_PAGE_2' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: '4px',
                textAlign: 'center',
                marginBottom: '9px',
                fontSize: '10px',
              }}
            >
              {weekStrip.map((d, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '4px 2px',
                    borderRadius: '7px',
                    background: d.active ? '#D97706' : '#18181B',
                    color: d.active ? '#FFFBEB' : '#A1A1AA',
                    fontWeight: d.active ? 800 : 500,
                  }}
                >
                  <div>{d.day}</div>
                  <div>{d.date}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {agendaItems.map((item) => (
              <label
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '11px',
                  cursor: 'pointer',
                  color: item.done ? '#71717A' : '#F4F4F5',
                  textDecoration: item.done ? 'line-through' : 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggleAgenda(item.id)}
                  style={{ accentColor: '#F59E0B', width: '14px', height: '14px' }}
                />
                <span style={{ color: '#FBBF24', fontFamily: 'monospace', fontSize: '10px' }}>{item.time}</span>
                <span>{item.title}</span>
              </label>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }}>
          {[
            { id: 'WEDNESDAY_DECK', icon: '✦', title: 'Wednesday', sub: '5-Tier Steward' },
            { id: 'AUDI_Q5_DESK', icon: '🚗', title: 'Audi Q5 Desk', sub: 'EA888 Cockpit' },
            { id: 'PARLOR_16BIT_25', icon: '🕹️', title: '16-Bit Parlor', sub: 'All 25 Games' },
            { id: 'LIBRARY_86', icon: '📚', title: 'Library (86)', sub: '+ 66-Bk Bible' },
            { id: 'SCAN_FOLIO', icon: '📷', title: 'Scan Note', sub: '0ms OCR' },
            { id: 'TASKS_CALENDAR', icon: '📅', title: 'Schedule', sub: 'Tasks & Plan' },
          ].map((door) => (
            <button
              key={door.id}
              type="button"
              onClick={() => handleDoorTap(door.id)}
              style={{
                padding: '9px 7px',
                borderRadius: '12px',
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'linear-gradient(180deg, #1A2030 0%, #0E121B 100%)',
                color: '#F4F4F5',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: '15px', marginBottom: '2px' }}>{door.icon}</div>
              <div style={{ fontSize: '11px', fontWeight: 700 }}>{door.title}</div>
              <div style={{ fontSize: '9px', color: '#FBBF24' }}>{door.sub}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
