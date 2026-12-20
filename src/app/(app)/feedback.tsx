import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { localHelp } from '@/composition/device';
import { useFeedbackStore } from '@/composition/stores';
import { FEEDBACK_REASONS } from '@/domain/clarity/taxonomy';
import type { FeedbackReason } from '@/domain/clarity/types';
import type { FeedbackPlace } from '@/domain/feedback/types';
import { detectSafetyConcern } from '@/domain/safety/detect';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { Chip } from '@/presentation/components/chip';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { IconButton } from '@/presentation/components/icon-button';
import { TextArea } from '@/presentation/components/text-area';
import { ThemedText } from '@/presentation/components/themed-text';
import { HelplinePills } from '@/presentation/features/safety/helpline-pills';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const REASON_ORDER = Object.keys(FEEDBACK_REASONS) as FeedbackReason[];
const PLACES: FeedbackPlace[] = [
  'questions',
  'feelings',
  'sort',
  'perspectives',
  'card',
  'message',
];

/** Flag a response that wasn't helpful, got it wrong, felt judgmental, or felt unsafe. */
export default function FeedbackScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ place?: string }>();
  const place = PLACES.find((candidate) => candidate === params.place) ?? 'card';
  const add = useFeedbackStore((state) => state.add);
  const [reason, setReason] = useState<FeedbackReason | null>(null);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const concern = detectSafetyConcern(note);
  const close = <IconButton icon="close" label="Close" onPress={() => router.back()} />;

  if (sent) {
    return (
      <AppScreen
        centered
        ambient={false}
        left={close}
        footer={<Button testID="feedback-done" label="Done" onPress={() => router.back()} />}>
        <View style={styles.thanks}>
          <View style={[styles.badge, { backgroundColor: colors.mint }]}>
            <Icon name="heart-outline" size={28} color="primary" />
          </View>
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            Thank you
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            This helps make the AI more careful and more useful.
          </ThemedText>
        </View>
      </AppScreen>
    );
  }

  return (
    <AppScreen
      keyboard
      ambient={false}
      left={close}
      footer={
        <Button
          testID="feedback-send"
          label="Send"
          disabled={!reason}
          onPress={() => {
            if (reason) {
              add({ place, reason, note });
              setSent(true);
            }
          }}
        />
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          What wasn’t right?
        </ThemedText>
        <ThemedText color="textMuted">Thank you for telling us. Pick what fits best.</ThemedText>
      </FadeIn>
      <FadeIn order={1}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="What wasn’t right"
          style={styles.chips}>
          {REASON_ORDER.map((option) => (
            <Chip
              key={option}
              testID={`reason-${option}`}
              label={FEEDBACK_REASONS[option].label}
              selected={reason === option}
              onSelect={() => setReason(option)}
            />
          ))}
        </View>
      </FadeIn>
      {reason === 'unsafe' ? (
        <View style={[styles.safety, { backgroundColor: colors.roseSoft }]}>
          <ThemedText variant="caption">
            If you’re not safe right now, these lines are free:
          </ThemedText>
          <HelplinePills helplines={localHelp().crisis.slice(0, 2)} />
        </View>
      ) : null}
      <FadeIn order={2} style={styles.block}>
        <ThemedText variant="label">Anything you’d like to add? (optional)</ThemedText>
        <TextArea
          testID="feedback-note"
          accessibilityLabel="Anything you’d like to add"
          value={note}
          onChangeText={setNote}
          placeholder="What would have been more helpful?"
          maxLength={500}
          minHeight={96}
        />
        <ThemedText variant="caption" color="textMuted">
          Please leave out names and private details.
        </ThemedText>
        {concern ? <CrisisCard concern={concern} /> : null}
      </FadeIn>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  safety: {
    borderRadius: radius.lg,
    gap: spacing.sm,
    padding: spacing.md,
  },
  block: {
    gap: spacing.sm,
  },
  thanks: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  centered: {
    textAlign: 'center',
  },
});
