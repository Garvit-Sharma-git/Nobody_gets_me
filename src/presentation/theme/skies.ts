import type { TimeOfDay } from '@/presentation/lib/dates';

/**
 * The sky behind Home's thought for today. White and muted stage text meet WCAG AA on every
 * `base` and `glow`; the rest is decoration.
 */
export const skies: Record<
  TimeOfDay,
  { base: string; glow: string; orb: string; farHill: string; nearHill: string }
> = {
  morning: {
    base: '#1C4A57',
    glow: '#7A4F55',
    orb: '#F8C9A4',
    farHill: '#2C6468',
    nearHill: '#1B5054',
  },
  afternoon: {
    base: '#124A55',
    glow: '#215F6F',
    orb: '#F6DB8C',
    farHill: '#2A7169',
    nearHill: '#1B5A55',
  },
  evening: {
    base: '#1B2748',
    glow: '#48437C',
    orb: '#F8EBC0',
    farHill: '#2A3F66',
    nearHill: '#173B46',
  },
};
