import AsyncStorage from '@react-native-async-storage/async-storage';

import { useCallsStore, useReflectionsStore } from '@/composition/stores';
import { clearThisPhone, finishClearing } from '@/composition/use-cases';
import { sampleReflections } from '@/domain/cards/samples';

/** Removing what's saved on this phone, and finishing it later if the app closed first. */
const saved = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(async () => {
  await AsyncStorage.clear();
  useReflectionsStore.setState({ reflections: sampleReflections() });
  await saved();
});

test('clearing removes the saved entries themselves', async () => {
  expect(await clearThisPhone()).toBe(true);
  const left = (await AsyncStorage.getAllKeys()).filter((key) => key !== 'ngm.onboarding');
  expect(left).toEqual([]);
});

test('a chat saved afterwards is kept as usual', async () => {
  await clearThisPhone();
  useReflectionsStore.setState({ reflections: sampleReflections() });
  await saved();
  await finishClearing();
  await useReflectionsStore.persist.rehydrate();
  expect(useReflectionsStore.getState().reflections).toHaveLength(sampleReflections().length);
});

test('opening the app never touches saved chats unless clearing was left unfinished', async () => {
  const before = await AsyncStorage.getItem('ngm.reflections');
  await finishClearing();
  expect(await AsyncStorage.getItem('ngm.reflections')).toBe(before);
  expect(useReflectionsStore.getState().reflections).not.toHaveLength(0);
});

test('clearing the app closed in the middle of is finished when it opens again', async () => {
  await AsyncStorage.setItem('ngm.clearing', '1');
  await finishClearing();
  await saved();
  expect(useReflectionsStore.getState().reflections).toEqual([]);
  expect(useCallsStore.getState().calls).toEqual([]);
  expect(await AsyncStorage.getItem('ngm.reflections')).toBeNull();
  expect(await AsyncStorage.getItem('ngm.clearing')).toBeNull();
});

test('a removal that fails is tried again', async () => {
  jest.mocked(AsyncStorage.removeItem).mockRejectedValueOnce(new Error('busy'));
  expect(await clearThisPhone()).toBe(true);
  expect(await AsyncStorage.getItem('ngm.reflections')).toBeNull();
});
