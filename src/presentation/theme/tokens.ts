import type { TextStyle } from 'react-native';

import { colors } from '@/presentation/theme/colors';
import { fontFamily } from '@/presentation/theme/fonts';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  /** Hero panels and the Clarity Card: the few things a screen is really about. */
  xl: 28,
  pill: 999,
} as const;

/**
 * Three heights, and no more: rows and tiles sit just off the page, the things a screen is about
 * sit higher, and floating chrome sits highest. The shadows are warm, never grey.
 */
export const elevation = {
  raised: `0 6px 18px ${colors.shadow}`,
  lifted: `0 12px 32px ${colors.shadowFloat}`,
  floating: `0 12px 32px ${colors.shadowFloat}, 0 2px 6px ${colors.shadow}`,
} as const;

/** Widest a column of content gets, so lines stay readable on tablets. */
export const maxContentWidth = 560;

/** Minimum touch target, following Android's 48dp guidance (iOS asks for 44pt). */
export const minTouchTarget = 48;

/**
 * Type scale. Large headings get tighter leading and negative tracking; small text gets
 * looser leading and slightly positive tracking. Hierarchy comes from size, weight and
 * leading together.
 */
export const typography = {
  display: { fontFamily: fontFamily.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  title: { fontFamily: fontFamily.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  heading: { fontSize: 19, lineHeight: 26, fontWeight: 600, letterSpacing: -0.2 },
  /** What the guide says in the chat: a little larger, to read easily while upset. */
  reading: { fontSize: 19, lineHeight: 29, fontWeight: 400, letterSpacing: -0.1 },
  body: { fontSize: 17, lineHeight: 26, fontWeight: 400 },
  bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: 600, letterSpacing: -0.1 },
  callout: { fontSize: 16, lineHeight: 23, fontWeight: 400 },
  label: { fontSize: 15, lineHeight: 22, fontWeight: 600 },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: 400, letterSpacing: 0.1 },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: 600, letterSpacing: 0.4 },
  /** A recovery key, to read and copy down character by character. */
  code: { fontFamily: fontFamily.mono, fontSize: 20, lineHeight: 30, letterSpacing: 1 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/**
 * How far each style may grow with the user's text-size setting. Body text scales freely;
 * display headings are capped so a single word never overflows the screen.
 */
export const maxFontScale: Record<TypographyVariant, number> = {
  display: 1.3,
  title: 1.4,
  heading: 1.8,
  reading: 2,
  body: 2.2,
  bodyStrong: 2.2,
  callout: 2.2,
  label: 2,
  caption: 2,
  overline: 1.8,
  code: 1.6,
};

/**
 * Above this text-size setting, things that sit side by side stack, and decoration makes way, so
 * words don't break in the middle.
 */
export const largeText = 1.4;

/**
 * Motion. Press feedback is fast; everything else settles with a critically damped spring
 * (no bounce) so movement feels calm rather than playful.
 */
export const motion = {
  pressIn: { duration: 100 },
  spring: { dampingRatio: 1, duration: 360 },
  enter: { duration: 420, stagger: 70, offset: 10 },
  /** Playful entrances with a little overshoot, kept for moments of delight. */
  pop: { dampingRatio: 0.62, duration: 560 },
  /** A springy settle after a squish or wiggle. */
  wobble: { dampingRatio: 0.45, duration: 480 },
  /** One inhale or one exhale of the decorative breathing animation. */
  breathe: { duration: 5000 },
} as const;
