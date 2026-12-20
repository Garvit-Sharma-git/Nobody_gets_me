import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useReflectionsStore } from '@/composition/stores';
import { savedCards } from '@/composition/use-cases';
import { NEXT_STEPS, STEP_TAKEN } from '@/domain/clarity/taxonomy';
import type { StepTaken } from '@/domain/clarity/types';
import { detectSafetyConcern } from '@/domain/safety/detect';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { Chip } from '@/presentation/components/chip';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { TextArea } from '@/presentation/components/text-area';
import { ThemedText } from '@/presentation/components/themed-text';
import { Toggle } from '@/presentation/components/toggle';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const TAKEN_ORDER = Object.keys(STEP_TAKEN) as StepTaken[];

/**
 * Looking back at a saved card: what happened after, whether the step was taken, and whether
 * it looks different now. Every answer is optional, and it joins the person's own card.
 */
export default function RevisitScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const reflection = useReflectionsStore((state) => state.reflections.find((r) => r.id === id));
  const [stepTaken, setStepTaken] = useState<StepTaken | null>(null);
  const [happened, setHappened] = useState('');
  const [seeNow, setSeeNow] = useState('');
  const [resolved, setResolved] = useState(false);
  const close = <IconButton icon="close" label="Close" onPress={() => router.back()} />;

  if (!reflection) {
    return (
      <AppScreen left={close} centered>
        <ThemedText variant="title" style={styles.centered}>
          This card is gone
        </ThemedText>
      </AppScreen>
    );
  }

  const step = reflection.nextStep;
  const concern = detectSafetyConcern(`${happened}\n${seeNow}`);
  const ready = stepTaken !== null || happened.trim() !== '' || seeNow.trim() !== '' || resolved;

  return (
    <AppScreen
      keyboard
      ambient={false}
      left={close}
      footer={
        <Button
          testID="revisit-save"
          label="Save to my card"
          haptic="success"
          sound={reflection.concern || concern ? undefined : 'done'}
          disabled={!ready}
          onPress={() => {
            savedCards.lookBack(
              reflection.id,
              {
                stepTaken,
                happened: happened.trim(),
                seeNow: seeNow.trim(),
              },
              resolved,
            );
            router.back();
          }}
        />
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="overline" color="textMuted">
          LOOKING BACK
        </ThemedText>
        <ThemedText variant="title" accessibilityRole="header">
          {reflection.title}
        </ThemedText>
        {step ? (
          <ThemedText color="textMuted">
            Your step: {NEXT_STEPS[step.kind].label}
            {step.note ? ` · ${step.note}` : ''}
          </ThemedText>
        ) : null}
      </FadeIn>

      <FadeIn order={1} style={styles.block}>
        <ThemedText variant="label">Did you take the next step?</ThemedText>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Did you take the next step?"
          style={styles.chips}>
          {TAKEN_ORDER.map((option) => (
            <Chip
              key={option}
              testID={`taken-${option}`}
              label={STEP_TAKEN[option].label}
              selected={stepTaken === option}
              onSelect={() => setStepTaken(stepTaken === option ? null : option)}
            />
          ))}
        </View>
      </FadeIn>

      <FadeIn order={2} style={styles.block}>
        <ThemedText variant="label">What happened after that?</ThemedText>
        <TextArea
          testID="revisit-happened"
          accessibilityLabel="What happened after that?"
          value={happened}
          onChangeText={setHappened}
          placeholder="Anything that changed, or nothing at all"
          maxLength={500}
          minHeight={88}
        />
      </FadeIn>

      <FadeIn order={3} style={styles.block}>
        <ThemedText variant="label">Do you see it differently now?</ThemedText>
        <TextArea
          testID="revisit-see-now"
          accessibilityLabel="Do you see it differently now?"
          value={seeNow}
          onChangeText={setSeeNow}
          placeholder="Has anything changed in how it feels?"
          maxLength={500}
          minHeight={88}
        />
      </FadeIn>

      {concern ? <CrisisCard concern={concern} /> : null}

      <FadeIn order={4}>
        <View style={[styles.toggle, { backgroundColor: colors.surface }]}>
          <View style={styles.flex}>
            <ThemedText variant="label">This feels resolved</ThemedText>
            <ThemedText variant="caption" color="textMuted">
              You can still open the card any time
            </ThemedText>
          </View>
          <Toggle
            testID="revisit-resolved"
            accessibilityLabel="This feels resolved"
            value={resolved}
            onValueChange={setResolved}
          />
        </View>
      </FadeIn>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  centered: {
    textAlign: 'center',
  },
  header: {
    gap: spacing.xs,
  },
  block: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  toggle: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
