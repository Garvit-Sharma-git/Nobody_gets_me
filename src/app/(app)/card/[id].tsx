import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, TextInput, View } from 'react-native';

import { useReflectionsStore } from '@/composition/stores';
import { savedCards } from '@/composition/use-cases';
import { cardFromReflection, cardText } from '@/domain/cards/clarity-card';
import { NEXT_STEPS, SAYS_SOMETHING, STEP_TAKEN } from '@/domain/clarity/taxonomy';
import { detectSafetyConcern } from '@/domain/safety/detect';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { AppScreen } from '@/presentation/components/app-screen';
import { BackButton } from '@/presentation/components/back-button';
import { Button } from '@/presentation/components/button';
import { ConfirmButton } from '@/presentation/components/confirm-button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { TextArea } from '@/presentation/components/text-area';
import { ThemedText } from '@/presentation/components/themed-text';
import { MessageBubble } from '@/presentation/features/reflect/components/chat/message-bubble';
import { ClarityCardView } from '@/presentation/features/reflect/components/clarity-card-view';
import { FlagButton } from '@/presentation/features/reflect/components/flag-button';
import { ReminderPicker } from '@/presentation/features/revisit/components/reminder-picker';
import { useTheme } from '@/presentation/hooks/use-theme';
import { friendlyDate } from '@/presentation/lib/dates';
import { radius, spacing, typography } from '@/presentation/theme/tokens';

/** One saved card: read it, look back on it, tweak it, share it, or delete it. */
export default function SavedCardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const reflection = useReflectionsStore((state) => state.reflections.find((r) => r.id === id));
  const update = useReflectionsStore((state) => state.update);
  const [editing, setEditing] = useState(false);
  const [showWords, setShowWords] = useState(false);
  const [title, setTitle] = useState(reflection?.title ?? '');
  const [summary, setSummary] = useState(reflection?.summary ?? '');
  const [note, setNote] = useState(reflection?.nextStep?.note ?? '');

  if (!reflection) {
    return (
      <AppScreen left={<BackButton />} centered>
        <ThemedText variant="title" style={styles.centered}>
          This card is gone
        </ThemedText>
      </AppScreen>
    );
  }

  const step = reflection.nextStep;
  const card = cardFromReflection(reflection);
  const input = [
    styles.input,
    typography.callout,
    { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
  ];

  if (editing) {
    const concern = detectSafetyConcern([title, summary, note].join('\n'));
    return (
      <AppScreen
        keyboard
        left={<BackButton />}
        footer={
          <>
            <Button
              testID="edit-save"
              label="Save changes"
              onPress={() => {
                update(reflection.id, {
                  title: title.trim() || reflection.title,
                  summary: summary.trim() || reflection.summary,
                  nextStep: step ? { ...step, note: note.trim() } : step,
                });
                setEditing(false);
              }}
            />
            <Button variant="quiet" label="Cancel" onPress={() => setEditing(false)} />
          </>
        }>
        <ThemedText variant="title" accessibilityRole="header">
          Edit card
        </ThemedText>
        <View style={styles.edit}>
          <ThemedText variant="overline" color="textMuted">
            TITLE
          </ThemedText>
          <TextInput
            testID="edit-title"
            accessibilityLabel="Title"
            value={title}
            onChangeText={setTitle}
            maxLength={60}
            style={input}
          />
          <ThemedText variant="overline" color="textMuted">
            WHAT HAPPENED
          </ThemedText>
          <TextArea
            testID="edit-summary"
            accessibilityLabel="What happened"
            value={summary}
            onChangeText={setSummary}
            maxLength={240}
            minHeight={96}
          />
          {step ? (
            <>
              <ThemedText variant="overline" color="textMuted">
                MY NEXT STEP · {NEXT_STEPS[step.kind].label.toUpperCase()}
              </ThemedText>
              <TextInput
                testID="edit-step"
                accessibilityLabel="Your next step"
                value={note}
                onChangeText={setNote}
                placeholder={NEXT_STEPS[step.kind].example}
                placeholderTextColor={colors.textMuted}
                maxLength={140}
                style={input}
              />
            </>
          ) : null}
        </View>
        {concern ? <CrisisCard concern={concern} /> : null}
      </AppScreen>
    );
  }

  const answers = reflection.words.answers;

  return (
    <AppScreen
      left={<BackButton />}
      footer={
        reflection.resolved ? undefined : (
          <Button
            testID="revisit-now"
            label="Revisit this card"
            icon="time-outline"
            onPress={() =>
              router.push({ pathname: '/revisit/[id]', params: { id: reflection.id } })
            }
          />
        )
      }>
      <FadeIn order={0}>
        <ClarityCardView card={card} />
      </FadeIn>

      <View style={styles.tools}>
        <Button
          testID="edit-card"
          variant="quiet"
          icon="create-outline"
          label="Edit"
          onPress={() => {
            // Start from the card as it is, not from changes cancelled last time.
            setTitle(reflection.title);
            setSummary(reflection.summary);
            setNote(reflection.nextStep?.note ?? '');
            setEditing(true);
          }}
        />
        <Button
          testID="share-card"
          variant="quiet"
          icon="share-outline"
          label="Share"
          accessibilityHint="Shares the card as text, wherever you choose"
          onPress={() => void Share.share({ message: cardText(card) }).catch(() => {})}
        />
      </View>

      {step && SAYS_SOMETHING.includes(step.kind) && !reflection.resolved ? (
        <Button
          testID="say-it"
          variant="secondary"
          icon="chatbubble-ellipses-outline"
          label="Help me say it"
          onPress={() => router.push({ pathname: '/say-it', params: { id: reflection.id } })}
        />
      ) : null}

      {reflection.resolved ? null : <ReminderPicker reflectionId={reflection.id} />}

      {reflection.revisits.length > 0 ? (
        <View style={styles.section}>
          <ThemedText variant="heading" accessibilityRole="header">
            Looking back
          </ThemedText>
          {reflection.revisits.map((revisit) => (
            <View
              key={revisit.at}
              style={[
                styles.revisit,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <ThemedText variant="caption" color="textMuted">
                {friendlyDate(revisit.at)}
                {revisit.stepTaken
                  ? ` · Took the step: ${STEP_TAKEN[revisit.stepTaken].label}`
                  : ''}
              </ThemedText>
              {revisit.happened ? (
                <ThemedText variant="callout">{revisit.happened}</ThemedText>
              ) : null}
              {revisit.seeNow ? (
                <ThemedText variant="callout" color="textMuted">
                  {revisit.seeNow}
                </ThemedText>
              ) : null}
            </View>
          ))}
          {reflection.resolved ? (
            <View style={styles.resolved}>
              <Icon name="checkmark-circle" size={18} color="primary" />
              <ThemedText variant="label" color="primary">
                This feels resolved
              </ThemedText>
            </View>
          ) : null}
        </View>
      ) : null}

      {reflection.words.text || reflection.conversation?.length ? (
        <View style={styles.section}>
          <PressableScale
            testID="toggle-words"
            accessibilityRole="button"
            accessibilityState={{ expanded: showWords }}
            accessibilityLabel={
              reflection.conversation?.length
                ? showWords
                  ? 'Hide the conversation'
                  : 'Show the conversation'
                : showWords
                  ? 'Hide what you wrote'
                  : 'Show what you wrote'
            }
            onPress={() => setShowWords(!showWords)}
            style={styles.wordsToggle}>
            <ThemedText variant="heading" style={styles.flex}>
              {reflection.conversation?.length ? 'The conversation' : 'What you wrote'}
            </ThemedText>
            <Icon name={showWords ? 'chevron-up' : 'chevron-down'} size={20} color="textMuted" />
          </PressableScale>
          {showWords && reflection.conversation?.length ? (
            <View testID="conversation" style={styles.conversation}>
              {reflection.conversation.map((line, index) => (
                <MessageBubble
                  key={`${index}-${line.from}`}
                  message={{ id: String(index), from: line.from, text: line.text }}
                />
              ))}
            </View>
          ) : showWords ? (
            <View style={[styles.words, { backgroundColor: colors.surfaceMuted }]}>
              <ThemedText variant="callout">{reflection.words.text}</ThemedText>
              {answers.map((pair) => (
                <View key={pair.question} style={styles.answer}>
                  <ThemedText variant="caption" color="textMuted">
                    {pair.question}
                  </ThemedText>
                  <ThemedText variant="callout">{pair.answer}</ThemedText>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <FlagButton place="card" />

      <ConfirmButton
        testID="delete-card"
        label="Delete this card"
        confirmLabel="Tap again to delete it"
        onConfirm={() => {
          savedCards.remove(reflection.id);
          router.back();
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  centered: {
    textAlign: 'center',
  },
  tools: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: -spacing.sm,
  },
  section: {
    gap: spacing.sm,
  },
  revisit: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    padding: spacing.sm + spacing.xs,
  },
  resolved: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  wordsToggle: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 44,
  },
  conversation: {
    gap: spacing.sm + spacing.xs,
  },
  words: {
    borderRadius: radius.md,
    gap: spacing.sm,
    padding: spacing.md,
  },
  answer: {
    gap: 2,
  },
  edit: {
    gap: spacing.sm,
  },
  input: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    minHeight: 48,
    paddingHorizontal: spacing.sm + spacing.xs,
  },
  flex: {
    flex: 1,
  },
});
