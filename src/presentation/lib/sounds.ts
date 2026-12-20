import type { SoundKind } from '@/application/ports/sounds';
import { soundPlayer } from '@/composition/device';
import { usePreferencesStore } from '@/composition/stores';

export type { SoundKind };

/**
 * Plays one of the app's few sounds, unless the person has turned them off. They mark something
 * finding its place, never an everyday tap, and stay away from calls, the lock, and anything to
 * do with safety.
 */
export function sound(kind: SoundKind): void {
  if (usePreferencesStore.getState().sounds) {
    soundPlayer.play(kind);
  }
}
