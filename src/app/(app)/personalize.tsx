import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { onboarding } from '@/composition/use-cases';
import type { Interest } from '@/domain/clarity/taxonomy';
import type { SupportMode } from '@/domain/onboarding/types';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { InterestOptions } from '@/presentation/features/onboarding/components/interest-options';
import { SupportOptions } from '@/presentation/features/onboarding/components/support-options';
import { spacing } from '@/presentation/theme/tokens';

const PREFERENCES_PROBLEM = 'Couldn’t save your changes. Please try again.';

/**
 * Settings → Your starting point: what tends to get stuck in their head, and what helps most,
 * with the same choices as onboarding and one Save changes. Saved means the account confirmed it;
 * if it couldn't, both go back to what was last saved, the screen stays open, and it says so.
 * New sessions follow the saved choices; sessions already started keep their own.
 */
export default function PersonalizeScreen() {
  const router = useRouter();
  const confirmedInterests = useOnboardingStore((state) => state.interests);
  const confirmedMode = useOnboardingStore((state) => state.supportMode);
  const [picked, setPicked] = useState<Interest[]>(confirmedInterests);
  const [mode, setMode] = useState<SupportMode | null>(confirmedMode);
  const [status, setStatus] = useState<'editing' | 'saving' | 'saved' | 'failed'>('editing');

  const change = <T,>(set: (value: T) => void) => {
    return (value: T) => {
      setStatus('editing');
      set(value);
    };
  };

  const save = async () => {
    if (status === 'saving') {
      return;
    }
    setStatus('saving');
    const ok = await onboarding.savePreferences({ interests: picked, supportMode: mode });
    if (ok) {
      setStatus('saved');
      return;
    }
    // Back to what the account last confirmed.
    const confirmed = useOnboardingStore.getState();
    setPicked(confirmed.interests);
    setMode(confirmed.supportMode);
    setStatus('failed');
  };

  return (
    <AppScreen
      ambient={false}
      left={<IconButton icon="close" label="Close" onPress={() => router.back()} />}
      footer={
        <View style={styles.footer}>
          {status === 'failed' ? (
            <View accessibilityRole="alert">
              <ThemedText
                testID="preferences-problem"
                variant="callout"
                color="textMuted"
                style={styles.centered}>
                {PREFERENCES_PROBLEM}
              </ThemedText>
            </View>
          ) : null}
          {status === 'saved' ? (
            <View accessibilityRole="alert">
              <ThemedText testID="preferences-saved" variant="callout" style={styles.centered}>
                Saved. Your next Clarity Session will start this way.
              </ThemedText>
            </View>
          ) : null}
          {status === 'saved' ? (
            <Button testID="personalize-done" label="Done" onPress={() => router.back()} />
          ) : (
            <Button
              testID="personalize-save"
              label={status === 'saving' ? 'Saving…' : 'Save changes'}
              haptic="confirm"
              disabled={status === 'saving'}
              onPress={() => void save()}
            />
          )}
        </View>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          Your starting point
        </ThemedText>
        <ThemedText color="textMuted">
          These preferences guide how new Clarity Sessions begin. They won’t change conversations
          you’ve already started.
        </ThemedText>
      </FadeIn>

      <View style={styles.part}>
        <ThemedText variant="heading" accessibilityRole="header">
          What tends to get stuck in your head?
        </ThemedText>
        <ThemedText variant="caption" color="textMuted">
          Pick up to three.
        </ThemedText>
        <InterestOptions picked={picked} onChange={change(setPicked)} />
      </View>

      <View style={styles.part}>
        <ThemedText variant="heading" accessibilityRole="header">
          What helps most?
        </ThemedText>
        <SupportOptions mode={mode} onChange={change(setMode)} />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  part: {
    gap: spacing.sm,
  },
  footer: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
