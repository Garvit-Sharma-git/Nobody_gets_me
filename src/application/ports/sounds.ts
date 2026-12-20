/**
 * The app's few sounds. `settle`: one soft note as something finds its place. `card`: a slow,
 * warm chord as the Clarity Card lands. `done`: two gentle notes when something is kept.
 */
export type SoundKind = 'settle' | 'card' | 'done';

export type SoundPlayer = { play: (kind: SoundKind) => void };
