/**
 * The colour palette. Nobody Gets Me uses one warm, light theme.
 * Every text and background pairing meets WCAG AA contrast (4.5:1), so check new pairings
 * before adding them.
 */
export const colors = {
  background: '#FAF8F5',
  surface: '#FFFFFF',
  surfaceMuted: '#F1EDE7',
  text: '#1F1D1A',
  textMuted: '#625C53',
  border: '#E2DCD3',
  primary: '#2F6B6F',
  primarySoft: '#E3EFEF',
  onPrimary: '#FFFFFF',
  danger: '#B3261E',
  // Soft pastels for glows, badges and cards. Dark and muted text read well on all of them;
  // teal text doesn't on lavender or rose, so use roseSoft behind teal.
  peach: '#F8D9C4',
  mint: '#CDEBE4',
  lavender: '#DCD5F5',
  butter: '#F8EBC0',
  rose: '#F7D3DC',
  roseSoft: '#FBE7EC',
  // Light enough for teal text, which plain peach isn't.
  peachSoft: '#FDF0E7',
  shadow: 'rgba(43, 33, 24, 0.08)',
  // Floating chrome, like the tab bar, sits a little higher than cards.
  shadowFloat: 'rgba(43, 33, 24, 0.12)',
  // The pause's cat: soft apricot fur, a deeper shade for its stripes, tail and outline, and a
  // rosy nose. Decoration only, so they never carry text.
  fur: '#F6CDAE',
  furShade: '#E2A77F',
  nose: '#D9837A',
  // The first screen's brain: soft pink lobes, lighter where the light catches them, with
  // deeper folds. Decoration only, so they never carry text.
  brainLight: '#FCCAD0',
  brain: '#F7A8B1',
  brainShade: '#EE8D99',
  brainFold: '#DD6A7B',
  // Dims the page behind a sheet the app draws itself, as in a browser.
  scrim: 'rgba(31, 29, 26, 0.4)',
  // The Untangle button: a lighter teal to start its gradient, and its soft glow.
  primaryBright: '#4C9296',
  primaryGlow: 'rgba(47, 107, 111, 0.35)',
  // The onboarding stage: one deep teal panel where the pastels really stand out. White and
  // muted stage text both read well on it, and so do the pastels themselves.
  stage: '#123F43',
  stageGlow: '#2B7A7C',
  onStage: '#FFFFFF',
  onStageMuted: '#C3DCDB',
} as const;

export type ColorName = keyof typeof colors;
