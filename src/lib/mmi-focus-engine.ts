/**
 * ============================================================================
 * DETERMINISTIC 3-MODE MMI INPUT & FOCUS ENGINE
 * Release: MarkV(CarOS.Audi) V5.5.0
 * Target: src/lib/mmi-focus-engine.ts
 * Modes: CARD_HOPPING | WIDGET_CAPTURE | ARCADE_RAW
 * ============================================================================
 */
import { AUDI_Q5_VEHICLE_PROFILE, type MmiSoftkeyCorner } from './audi-q5-profile';

export type MmiScopeMode = 'CARD_HOPPING' | 'WIDGET_CAPTURE' | 'ARCADE_RAW';

export type MmiIntent =
  | { readonly type: 'ROTARY_STEP'; readonly delta: -1 | 1 }
  | { readonly type: 'CENTER_PUSH' }
  | { readonly type: 'SOFTKEY'; readonly corner: MmiSoftkeyCorner }
  | { readonly type: 'BACK' }
  | { readonly type: 'MENU' };

export interface MmiArcadeBridge {
  steerDelta(delta: -1 | 1): void;
  fireAction(): void;
  exitArcade(): void;
}

export interface MmiFocusEngineOptions {
  readonly getFocusRing: () => readonly string[];
  readonly onFocusChange: (focusId: string | null) => void;
  readonly onActivateFocus: (focusId: string) => void;
  readonly onSoftkey: (corner: MmiSoftkeyCorner) => void;
  readonly onBack: () => void;
  readonly onMenu: () => void;
  readonly onWidgetStep?: (delta: -1 | 1) => void;
  readonly onWidgetActivate?: () => void;
  readonly arcadeBridge?: MmiArcadeBridge;
}

export class MmiFocusEngine {
  private mode: MmiScopeMode = 'CARD_HOPPING';
  private focusIndex = 0;
  private pendingRotaryDelta = 0;
  private rafId: number | null = null;
  private readonly options: MmiFocusEngineOptions;

  constructor(options: MmiFocusEngineOptions) {
    this.options = options;
  }

  public getMode(): MmiScopeMode {
    return this.mode;
  }

  public setMode(nextMode: MmiScopeMode): void {
    this.mode = nextMode;
    this.pendingRotaryDelta = 0;
    if (nextMode === 'CARD_HOPPING') {
      this.syncFocusBounds();
    }
  }

  public setFocusById(focusId: string): void {
    const ring = this.options.getFocusRing();
    const idx = ring.indexOf(focusId);
    if (idx !== -1) {
      this.focusIndex = idx;
      this.options.onFocusChange(ring[idx] ?? null);
    }
  }

  public resetFocus(): void {
    this.focusIndex = 0;
    const ring = this.options.getFocusRing();
    this.options.onFocusChange(ring[0] ?? null);
  }

  public handleKeyDown(e: KeyboardEvent): boolean {
    const intent = this.mapKeyboardEvent(e);
    if (!intent) return false;
    e.preventDefault();
    this.dispatchIntent(intent);
    return true;
  }

  public handleWheel(e: WheelEvent): boolean {
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return false;
    e.preventDefault();
    const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    this.queueRotaryStep(raw > 0 ? 1 : -1);
    return true;
  }

  public dispatchIntent(intent: MmiIntent): void {
    if (intent.type === 'MENU') {
      this.setMode('CARD_HOPPING');
      this.options.onMenu();
      return;
    }
    if (intent.type === 'SOFTKEY') {
      this.options.onSoftkey(intent.corner);
      return;
    }
    if (intent.type === 'BACK') {
      if (this.mode === 'WIDGET_CAPTURE') {
        this.setMode('CARD_HOPPING');
        return;
      }
      if (this.mode === 'ARCADE_RAW') {
        this.options.arcadeBridge?.exitArcade();
        this.setMode('CARD_HOPPING');
        return;
      }
      this.options.onBack();
      return;
    }
    if (this.mode === 'ARCADE_RAW') {
      if (intent.type === 'ROTARY_STEP') {
        this.options.arcadeBridge?.steerDelta(intent.delta);
      } else if (intent.type === 'CENTER_PUSH') {
        this.options.arcadeBridge?.fireAction();
      }
      return;
    }
    if (this.mode === 'WIDGET_CAPTURE') {
      if (intent.type === 'ROTARY_STEP') {
        this.options.onWidgetStep?.(intent.delta);
      } else if (intent.type === 'CENTER_PUSH') {
        this.options.onWidgetActivate?.();
      }
      return;
    }
    // CARD_HOPPING Mode
    if (intent.type === 'ROTARY_STEP') {
      this.queueRotaryStep(intent.delta);
    } else if (intent.type === 'CENTER_PUSH') {
      const ring = this.options.getFocusRing();
      const target = ring[this.focusIndex];
      if (target) {
        this.options.onActivateFocus(target);
      }
    }
  }

  public destroy(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private queueRotaryStep(delta: -1 | 1): void {
    if (this.mode === 'ARCADE_RAW') {
      this.options.arcadeBridge?.steerDelta(delta);
      return;
    }
    this.pendingRotaryDelta += delta;
    if (this.rafId !== null) return;
    const flush = () => {
      this.rafId = null;
      const step = this.pendingRotaryDelta;
      this.pendingRotaryDelta = 0;
      if (step === 0) return;
      if (this.mode === 'WIDGET_CAPTURE') {
        this.options.onWidgetStep?.(step > 0 ? 1 : -1);
        return;
      }
      const ring = this.options.getFocusRing();
      if (ring.length === 0) {
        this.options.onFocusChange(null);
        return;
      }
      this.focusIndex = (this.focusIndex + (step % ring.length) + ring.length) % ring.length;
      this.options.onFocusChange(ring[this.focusIndex] ?? null);
    };
    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(flush);
    } else {
      flush();
    }
  }

  private syncFocusBounds(): void {
    const ring = this.options.getFocusRing();
    if (ring.length === 0) {
      this.focusIndex = 0;
      this.options.onFocusChange(null);
      return;
    }
    if (this.focusIndex >= ring.length) {
      this.focusIndex = 0;
    }
    this.options.onFocusChange(ring[this.focusIndex] ?? null);
  }

  private mapKeyboardEvent(e: KeyboardEvent): MmiIntent | null {
    const { controls } = AUDI_Q5_VEHICLE_PROFILE;
    const key = e.key;
    const code = e.code;
    if ((controls.rotaryCcw as readonly string[]).includes(key) || (controls.rotaryCcw as readonly string[]).includes(code)) {
      return { type: 'ROTARY_STEP', delta: -1 };
    }
    if ((controls.rotaryCw as readonly string[]).includes(key) || (controls.rotaryCw as readonly string[]).includes(code)) {
      return { type: 'ROTARY_STEP', delta: 1 };
    }
    if ((controls.centerPush as readonly string[]).includes(key) || (controls.centerPush as readonly string[]).includes(code)) {
      return { type: 'CENTER_PUSH' };
    }
    if ((controls.backButton as readonly string[]).includes(key) || (controls.backButton as readonly string[]).includes(code)) {
      return { type: 'BACK' };
    }
    if ((controls.menuButton as readonly string[]).includes(key) || (controls.menuButton as readonly string[]).includes(code)) {
      return { type: 'MENU' };
    }
    const corners: readonly MmiSoftkeyCorner[] = ['TL', 'TR', 'BL', 'BR'];
    for (const corner of corners) {
      const list = controls.softkeys[corner] as readonly string[];
      if (list.includes(key) || list.includes(code)) {
        return { type: 'SOFTKEY', corner };
      }
    }
    return null;
  }
}
