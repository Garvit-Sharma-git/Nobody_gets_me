import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { useSessionStore } from '@/composition/stores';
import { chatGuide } from '@/composition/use-cases';
import { NEXT_STEPS } from '@/domain/clarity/taxonomy';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { IconButton } from '@/presentation/components/icon-button';
import { TextArea } from '@/presentation/components/text-area';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing, typography } from '@/presentation/theme/tokens';

/** A small edit to the card before saving: its title, what happened, and the step's words. */
export default function EditCardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const clarity = useSessionStore((state) => state.clarity);
  const nextStep = useSessionStore((state) => state.nextStep);
  const editCard = useSessionStore((state) => state.editCard);
  const setNextStep = useSessionStore((state) => state.setNextStep);
  const [title, setTitle] = useState(clarity?.title ?? '');
  const [summary, setSummary] = useState(clarity?.summary ?? '');
  const [note, setNote] = useState(nextStep?.note ?? '');
  const close = <IconButton icon="close" label="Close" onPress={() => router.back()} />;

  if (!clarity) {
    return (
      <AppScreen left={close} centered>
        <ThemedText variant="title">This card is gone</ThemedText>
      </AppScreen>
    );
  }

  const input = [
    styles.input,
    typography.callout,
    { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
  ];

  return (
    <AppScreen
      keyboard
      ambient={false}
      left={close}
      footer={
        <Button
          testID="edit-card-done"
          label="Done"
          onPress={() => {
            editCard({
              title: title.trim() || clarity.title,
              summary: summary.trim() || clarity.summary,
            });
            if (nextStep) {
              setNextStep({ ...nextStep, note: note.trim() });
            }
            chatGuide.noticed([title, summary, note].join('\n'));
            router.back();
          }}
        />
      }>
      <ThemedText variant="title" accessibilityRole="header">
        A small edit
      </ThemedText>
      <ThemedText variant="overline" color="textMuted">
        TITLE
      </ThemedText>
      <TextInput
        testID="edit-card-title"
        accessibilityLabel="Title"
        value={title}
        onChangeText={setTitle}
        maxLength={60}
        selectionColor={colors.primary}
        style={input}
      />
      <ThemedText variant="overline" color="textMuted">
        WHAT HAPPENED
      </ThemedText>
      <TextArea
        testID="edit-card-summary"
        accessibilityLabel="What happened"
        value={summary}
        onChangeText={setSummary}
        maxLength={240}
        minHeight={96}
      />
      {nextStep ? (
        <>
          <ThemedText variant="overline" color="textMuted">
            MY NEXT STEP · {NEXT_STEPS[nextStep.kind].label.toUpperCase()}
          </ThemedText>
          <TextInput
            testID="edit-card-step"
            accessibilityLabel="Your next step, in your own words"
            value={note}
            onChangeText={setNote}
            placeholder={NEXT_STEPS[nextStep.kind].example}
            placeholderTextColor={colors.textMuted}
            maxLength={140}
            selectionColor={colors.primary}
            style={input}
          />
        </>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  input: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    minHeight: 48,
    paddingHorizontal: spacing.sm + spacing.xs,
  },
});
