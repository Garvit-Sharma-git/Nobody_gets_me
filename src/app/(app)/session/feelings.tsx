import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { ThemedText } from '@/components/themed-text';
import { CrisisCard } from '@/features/reflect/components/crisis-card';
import { DemoBadge } from '@/features/reflect/components/demo-badge';
import { FlagButton } from '@/features/reflect/components/flag-button';
import { PickList } from '@/features/reflect/components/pick-list';
import { SessionFrame, SessionGone, StepHeader } from '@/features/reflect/components/session-frame';
import { useSessionStore } from '@/features/reflect/session-store';
import { FEELINGS, NEEDS } from '@/features/reflect/taxonomy';
import { spacing } from '@/theme/tokens';

/**
 * Reflecting back what the person may feel and need, as gentle suggestions they can change.
 * Feelings are about them; nothing here is a label for anyone.
 */
export default function FeelingsScreen() {
  const router = useRouter();
  const clarity = useSessionStore((state) => state.clarity);
  const feelings = useSessionStore((state) => state.feelings);
  const needs = useSessionStore((state) => state.needs);
  const setFeelings = useSessionStore((state) => state.setFeelings);
  const setNeeds = useSessionStore((state) => state.setNeeds);

  if (!clarity) {
    return <SessionGone />;
  }

  return (
    <SessionFrame
      step="feelings"
      footer={
        <Button
          testID="feelings-continue"
          label="Continue"
          icon="arrow-forward"
          onPress={() => router.push('/session/sort')}
        />
      }>
      <DemoBadge />
      {clarity.concern ? <CrisisCard concern="abuse" /> : null}
      <FadeIn order={0}>
        <StepHeader
          title="It sounds like you might be feeling…"
          line="Change anything that doesn’t fit. You know this better than anyone."
        />
      </FadeIn>
      <FadeIn order={1}>
        <PickList
          testID="feeling"
          options={FEELINGS}
          suggested={clarity.feelings}
          value={feelings}
          onChange={setFeelings}
          max={3}
          label="Feelings"
          moreLabel="More feelings"
        />
      </FadeIn>
      <FadeIn order={2} style={styles.needs}>
        <ThemedText variant="heading" accessibilityRole="header">
          And you may be looking for…
        </ThemedText>
        <PickList
          testID="need"
          options={NEEDS}
          suggested={clarity.needs}
          value={needs}
          onChange={setNeeds}
          max={3}
          label="What you may be looking for"
          moreLabel="More"
        />
      </FadeIn>
      <View>
        <FlagButton place="feelings" />
      </View>
    </SessionFrame>
  );
}

const styles = StyleSheet.create({
  needs: {
    gap: spacing.sm + spacing.xs,
  },
});
