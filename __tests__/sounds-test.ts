import { usePreferencesStore } from '@/composition/stores';
import { sound } from '@/presentation/lib/sounds';

const audio = jest.requireMock('expo-audio');
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  usePreferencesStore.getState().reset();
  audio.setAudioModeAsync.mockClear();
  audio.createAudioPlayer.mockClear();
});

describe('sounds', () => {
  test('off means off', async () => {
    usePreferencesStore.getState().setSounds(false);
    sound('card');
    await settle();
    expect(audio.setAudioModeAsync).not.toHaveBeenCalled();
    expect(audio.createAudioPlayer).not.toHaveBeenCalled();
  });

  test('the silent switch wins, other audio carries on, and a sound can play again', async () => {
    sound('card');
    await settle();
    expect(audio.setAudioModeAsync).toHaveBeenCalledWith({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    });
    const player = audio.createAudioPlayer.mock.results[0].value;
    sound('card');
    await settle();
    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(player.seekTo).toHaveBeenCalledWith(0);
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  test('a phone that can’t play one carries on', async () => {
    audio.setAudioModeAsync.mockRejectedValueOnce(new Error('busy'));
    expect(() => sound('done')).not.toThrow();
    await settle();
  });
});
