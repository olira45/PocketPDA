import React from 'react';

const MOTION_ONLY_PROPS = new Set([
  'initial',
  'animate',
  'exit',
  'transition',
  'variants',
  'whileHover',
  'whileTap',
  'whileFocus',
  'whileInView',
  'viewport',
  'layout',
  'layoutId',
]);

function stripMotionProps(props: Record<string, unknown>) {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    if (!MOTION_ONLY_PROPS.has(k)) clean[k] = v;
  }
  return clean;
}

export const motion: Record<string, React.ComponentType<any>> = new Proxy(
  {},
  {
    get(_target, tag: string) {
      return React.forwardRef((props: Record<string, unknown>, ref) =>
        React.createElement(tag, { ...stripMotionProps(props), ref }),
      );
    },
  },
);

export function AnimatePresence({ children }: { children?: React.ReactNode; mode?: string; initial?: boolean }) {
  return React.createElement(React.Fragment, null, children);
}

export function useReducedMotion(): boolean {
  return false;
}
