import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { SoundKind, SoundPlayer } from '@/application/ports/sounds';

type Audio = typeof import('expo-audio');
type Player = ReturnType<Audio['createAudioPlayer']>;

const SOURCES: Record<SoundKind, number> = {
  settle: require('../../../assets/sounds/settle.m4a'),
  card: require('../../../assets/sounds/card.m4a'),
  done: require('../../../assets/sounds/done.m4a'),
};

let loaded: Audio | null | undefined;
const players = new Map<SoundKind, Player>();

/** Null in a build made before sounds were added, which then simply stays quiet. */
function audio(): Audio | null {
  if (loaded === undefined) {
    loaded = null;
    if (Platform.OS === 'web' || requireOptionalNativeModule('ExpoAudio') !== null) {
      try {
        // A plain require, so the package loads only on phones that have the module.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        loaded = require('expo-audio') as Audio;
      } catch {
        loaded = null;
      }
    }
  }
  return loaded;
}

async function play(kind: SoundKind): Promise<void> {
  const module = audio();
  if (!module) {
    return;
  }
  // Set every time, because a call or voice typing changes the phone's audio settings. The silent
  // switch keeps these quiet, and music or a podcast carries on underneath.
  await module.setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
  let player = players.get(kind);
  if (player) {
    await player.seekTo(0);
  } else {
    player = module.createAudioPlayer(SOURCES[kind]);
    players.set(kind, player);
  }
  player.play();
}

export const soundPlayer: SoundPlayer = {
  play: (kind) => {
    // A sound is a nicety; a phone that can't play one must never break a flow.
    play(kind).catch(() => {});
  },
};
