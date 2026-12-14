import type {AccentColor} from '../types/pda';

export interface AccentThemeConfig {
  id: AccentColor;
  label: string;
  swatchHex: string;
  solidBg: string;
  glassBg: string;
  hoverBg: string;
  backFaceBg: string;
  text: string;
  darkText: string;
  hoverText: string;
  ring: string;
  subtleText: string;
}

export const ACCENT_ORDER: AccentColor[] = [
  'cobalt',
  'teal',
  'emerald',
  'crimson',
  'amber',
  'violet',
];

export const ACCENT_THEMES: Record<AccentColor, AccentThemeConfig> = {
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt',
    swatchHex: '#1D4ED8',
    solidBg: 'bg-[#1D4ED8]',
    glassBg: 'bg-[#1D4ED8]/88 backdrop-blur-md',
    hoverBg: 'hover:bg-[#1E40AF]',
    backFaceBg: 'bg-[#173AA2]/95 backdrop-blur-md',
    text: 'text-blue-600',
    darkText: 'dark:text-blue-400',
    hoverText: 'hover:text-blue-600 dark:hover:text-blue-400',
    ring: 'ring-blue-500',
    subtleText: 'text-blue-100',
  },
  teal: {
    id: 'teal',
    label: 'Teal',
    swatchHex: '#0F766E',
    solidBg: 'bg-[#0F766E]',
    glassBg: 'bg-[#0F766E]/88 backdrop-blur-md',
    hoverBg: 'hover:bg-[#115E59]',
    backFaceBg: 'bg-[#0D5B55]/95 backdrop-blur-md',
    text: 'text-teal-600',
    darkText: 'dark:text-teal-400',
    hoverText: 'hover:text-teal-600 dark:hover:text-teal-400',
    ring: 'ring-teal-500',
    subtleText: 'text-teal-100',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatchHex: '#047857',
    solidBg: 'bg-[#047857]',
    glassBg: 'bg-[#047857]/88 backdrop-blur-md',
    hoverBg: 'hover:bg-[#065F46]',
    backFaceBg: 'bg-[#065F46]/95 backdrop-blur-md',
    text: 'text-emerald-600',
    darkText: 'dark:text-emerald-400',
    hoverText: 'hover:text-emerald-600 dark:hover:text-emerald-400',
    ring: 'ring-emerald-500',
    subtleText: 'text-emerald-100',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    swatchHex: '#BE123C',
    solidBg: 'bg-[#BE123C]',
    glassBg: 'bg-[#BE123C]/88 backdrop-blur-md',
    hoverBg: 'hover:bg-[#9F1239]',
    backFaceBg: 'bg-[#931135]/95 backdrop-blur-md',
    text: 'text-rose-600',
    darkText: 'dark:text-rose-400',
    hoverText: 'hover:text-rose-600 dark:hover:text-rose-400',
    ring: 'ring-rose-500',
    subtleText: 'text-rose-100',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    swatchHex: '#B45309',
    solidBg: 'bg-[#B45309]',
    glassBg: 'bg-[#B45309]/88 backdrop-blur-md',
    hoverBg: 'hover:bg-[#92400E]',
    backFaceBg: 'bg-[#8A3C0B]/95 backdrop-blur-md',
    text: 'text-amber-600',
    darkText: 'dark:text-amber-400',
    hoverText: 'hover:text-amber-600 dark:hover:text-amber-400',
    ring: 'ring-amber-500',
    subtleText: 'text-amber-100',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    swatchHex: '#5B21B6',
    solidBg: 'bg-[#5B21B6]',
    glassBg: 'bg-[#5B21B6]/88 backdrop-blur-md',
    hoverBg: 'hover:bg-[#4C1D95]',
    backFaceBg: 'bg-[#431887]/95 backdrop-blur-md',
    text: 'text-violet-600',
    darkText: 'dark:text-violet-400',
    hoverText: 'hover:text-violet-600 dark:hover:text-violet-400',
    ring: 'ring-violet-500',
    subtleText: 'text-violet-100',
  },
};

export function getAccentTheme(accent?: AccentColor): AccentThemeConfig {
  return ACCENT_THEMES[accent ?? 'cobalt'] ?? ACCENT_THEMES.cobalt;
}
