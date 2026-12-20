import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StyleSheet } from 'react-native';

import { LaunchCover, LONGEST_WAIT_MS } from '@/presentation/components/launch-cover';
import { motion } from '@/presentation/theme/tokens';

import appConfig from '../app.json';

jest.mock('expo-splash-screen', () => ({ hide: jest.fn() }));

/** The cover is hidden from screen readers, so the tests have to ask for hidden things. */
const hidden = { includeHiddenElements: true };
const cover = () => screen.queryByTestId('launch-cover', hidden);
const drawKnot = () => fireEvent(screen.getByTestId('launch-knot', hidden), 'loadEnd');
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const FADE_MS = motion.enter.duration + 100;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the launch cover', () => {
  test('takes over from the splash screen, then leaves once the first screen is up', async () => {
    await render(<LaunchCover firstScreenUp={false} />);
    expect(SplashScreen.hide).not.toHaveBeenCalled();

    await drawKnot();
    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
    await wait(LONGEST_WAIT_MS / 2);
    expect(cover()).toBeTruthy();
    expect(cover()?.props.pointerEvents).toBe('auto');

    await screen.rerender(<LaunchCover firstScreenUp />);
    expect(cover()?.props.pointerEvents).toBe('none');
    await wait(FADE_MS);
    expect(cover()).toBeNull();
  });

  test('waits for its own copy to be drawn, even if the first screen is faster', async () => {
    await render(<LaunchCover firstScreenUp />);
    await wait(FADE_MS);
    expect(SplashScreen.hide).not.toHaveBeenCalled();
    expect(cover()).toBeTruthy();

    await drawKnot();
    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
    await wait(FADE_MS);
    expect(cover()).toBeNull();
  });

  test('never leaves anyone stuck on the splash screen', async () => {
    await render(<LaunchCover firstScreenUp={false} />);
    await wait(LONGEST_WAIT_MS);
    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
    await wait(FADE_MS);
    expect(cover()).toBeNull();
  });

  test('looks exactly like the splash screen in app.json', async () => {
    const [, splash] = appConfig.expo.plugins.find(
      (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
    ) as [string, { backgroundColor: string; imageWidth: number }];
    await render(<LaunchCover firstScreenUp={false} />);

    expect(StyleSheet.flatten(cover()?.props.style).backgroundColor).toBe(splash.backgroundColor);
    const knot = StyleSheet.flatten(screen.getByTestId('launch-knot', hidden).props.style);
    expect([knot.width, knot.height]).toEqual([splash.imageWidth, splash.imageWidth]);
  });
});
