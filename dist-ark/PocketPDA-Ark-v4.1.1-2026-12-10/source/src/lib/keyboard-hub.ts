export interface KeyboardShortcutEventLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  defaultPrevented?: boolean;
  target?: EventTarget | null;
}

function isEditableElement(el: unknown): boolean {
  if (!el || typeof el !== 'object') return false;
  const node = el as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };
  const tag = (node.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (node.isContentEditable) return true;
  if (node.getAttribute?.('contenteditable') === 'true') return true;
  if (node.closest?.('[contenteditable="true"], [data-shortcut-ignore="true"]')) return true;
  return false;
}

/**
 * Unified keyboard-shortcut safety guard (adapted from Emulator's InputHelper discipline).
 * Ignores shortcuts whenever typing in form fields, editing rich text, capturing ink/audio,
 * or holding Ctrl/Meta/Alt modifiers.
 */
export function shouldIgnoreKeyboardShortcut(
  event: KeyboardShortcutEventLike,
  activeEl?: unknown
): boolean {
  if (event.defaultPrevented) return true;
  if (event.ctrlKey || event.metaKey || event.altKey) return true;

  const active =
    activeEl !== undefined
      ? activeEl
      : typeof document !== 'undefined'
        ? document.activeElement
        : null;

  if (isEditableElement(active)) return true;
  if (isEditableElement(event.target)) return true;

  // Guard if any active ink pad or audio recorder explicitly flags live capture on the page
  if (typeof document !== 'undefined' && document.querySelector?.('[data-shortcut-capturing="true"]')) {
    return true;
  }
  return false;
}
