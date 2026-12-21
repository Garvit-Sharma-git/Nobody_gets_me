import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { localHelp } from '@/composition/device';
import { usePreferencesStore, useSessionStore } from '@/composition/stores';
import { chatGuide } from '@/composition/use-cases';
import { cardFromSession } from '@/domain/cards/clarity-card';
import { FEELINGS, NEEDS, NEXT_STEPS, SAYS_SOMETHING } from '@/domain/clarity/taxonomy';
import type { ChatStep, LineSide } from '@/domain/clarity/types';
import { needsEmergencyNote } from '@/domain/safety/helplines';
import { Button } from '@/presentation/components/button';
import { Icon } from '@/presentation/components/icon';
import { PopIn } from '@/presentation/components/pop-in';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { ClarityCardView } from '@/presentation/features/reflect/components/clarity-card-view';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { FlagButton } from '@/presentation/features/reflect/components/flag-button';
import { LineList } from '@/presentation/features/reflect/components/line-list';
import { NextStepList } from '@/presentation/features/reflect/components/next-step-list';
import { PickList } from '@/presentation/features/reflect/components/pick-list';
import { ReminderPicker } from '@/presentation/features/revisit/components/reminder-picker';
import { HelplineList } from '@/presentation/features/safety/helpline-list';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { sound } from '@/presentation/lib/sounds';
import { radius, spacing } from '@/presentation/theme/tokens';

function Feelings({ current }: { current: boolean }) {
  // While the AI reads a typed reply, a tap would move on twice.
  const busy = useSessionStore((state) => state.busy);
  const clarity = useSessionStore((state) => state.clarity);
  const feelings = useSessionStore((state) => state.feelings);
  const needs = useSessionStore((state) => state.needs);
  const setFeelings = useSessionStore((state) => state.setFeelings);
  const setNeeds = useSessionStore((state) => state.setNeeds);
  if (!clarity) {
    return null;
  }
  return (
    <View style={styles.block}>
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
      <ThemedText variant="label">What matters to you</ThemedText>
      <PickList
        testID="need"
        options={NEEDS}
        suggested={clarity.needs}
        value={needs}
        onChange={setNeeds}
        max={3}
        label="What matters to you"
        moreLabel="More"
      />
      {current ? (
        <Button
          testID="looks-right"
          label="Looks right"
          disabled={busy}
          onPress={() => void chatGuide.goOn()}
        />
      ) : null}
    </View>
  );
}

function Sort({ current }: { current: boolean }) {
  const busy = useSessionStore((state) => state.busy);
  const router = useRouter();
  const { colors } = useTheme();
  const clarity = useSessionStore((state) => state.clarity);
  const lines = useSessionStore((state) => state.lines);
  if (!clarity) {
    return null;
  }
  const edit = (id: string) => router.push({ pathname: '/session/edit-line', params: { id } });
  const add = (side: LineSide) => router.push({ pathname: '/session/edit-line', params: { side } });
  return (
    <View style={styles.block}>
      <LineList
        testID="known-list"
        side="known"
        title="What you know"
        hint="Things you saw, heard or were told"
        lines={lines.filter((line) => line.side === 'known')}
        empty="Nothing here yet."
        addLabel="Add something you know"
        onEdit={(line) => edit(line.id)}
        onAdd={() => add('known')}
      />
      <LineList
        testID="assumed-list"
        side="assumed"
        title="What you might be assuming"
        hint="Guesses, readings and worries"
        lines={lines.filter((line) => line.side === 'assumed')}
        empty="Nothing here. Is there a story you’re telling yourself about why it happened?"
        addLabel="Add an assumption"
        onEdit={(line) => edit(line.id)}
        onAdd={() => add('assumed')}
      />
      {clarity.unknowns.length > 0 ? (
        <View style={styles.unknowns}>
          <ThemedText variant="label">What you don’t know yet</ThemedText>
          {clarity.unknowns.map((unknown) => (
            <ThemedText key={unknown} variant="callout" color="textMuted">
              • {unknown}
            </ThemedText>
          ))}
        </View>
      ) : null}
      <View style={[styles.question, { backgroundColor: colors.primarySoft }]}>
        <ThemedText variant="overline" color="primary">
          A QUESTION WORTH ASKING YOURSELF
        </ThemedText>
        <ThemedText variant="bodyStrong">{clarity.honestQuestion}</ThemedText>
      </View>
      {current ? (
        <Button
          testID="sort-continue"
          label="Continue"
          disabled={busy}
          onPress={() => void chatGuide.goOn()}
        />
      ) : null}
    </View>
  );
}

function Perspectives({ current }: { current: boolean }) {
  const busy = useSessionStore((state) => state.busy);
  const { colors } = useTheme();
  const perspectives = useSessionStore((state) => state.clarity?.perspectives ?? []);
  const chosen = useSessionStore((state) => state.perspectiveIndex);
  const choose = useSessionStore((state) => state.choosePerspective);
  return (
    <View style={styles.block}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Perspectives" style={styles.list}>
        {perspectives.map((perspective, index) => {
          const selected = chosen === index;
          return (
            <PressableScale
              key={perspective}
              testID={`perspective-${index}`}
              accessibilityRole="radio"
              accessibilityLabel={perspective}
              accessibilityState={{ checked: selected }}
              pressedScale={0.98}
              onPress={() => {
                if (!selected) {
                  haptic('selection');
                  choose(index);
                }
              }}
              style={[
                styles.option,
                {
                  backgroundColor: selected ? colors.primarySoft : colors.surface,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}>
              <ThemedText variant="callout" style={styles.flex}>
                {perspective}
              </ThemedText>
              <View
                style={[
                  styles.radio,
                  { borderColor: selected ? colors.primary : colors.border },
                  selected && { backgroundColor: colors.primary },
                ]}>
                {selected ? <Icon name="checkmark" size={14} color="onPrimary" /> : null}
              </View>
            </PressableScale>
          );
        })}
      </View>
      {current ? (
        <Button
          testID="perspectives-continue"
          disabled={busy}
          label="Continue"
          onPress={() => void chatGuide.goOn()}
        />
      ) : null}
    </View>
  );
}

function NextStep({ current }: { current: boolean }) {
  const busy = useSessionStore((state) => state.busy);
  const nextStep = useSessionStore((state) => state.nextStep);
  const setNextStep = useSessionStore((state) => state.setNextStep);
  return (
    <View style={styles.block}>
      <NextStepList
        value={nextStep?.kind ?? null}
        onChange={(kind) =>
          setNextStep({ kind, note: nextStep?.kind === kind ? nextStep.note : '' })
        }
      />
      {current ? (
        <Button
          testID="make-card"
          label="Make my card"
          icon="arrow-forward"
          haptic="confirm"
          disabled={!nextStep || busy}
          onPress={() => void chatGuide.goOn()}
        />
      ) : null}
    </View>
  );
}

function Card({ current }: { current: boolean }) {
  const router = useRouter();
  const session = useSessionStore();
  const setNextStep = useSessionStore((state) => state.setNextStep);
  const card = cardFromSession(session);
  // The card lands with a warm chord, once. Not when it names a safety concern.
  const chime = current && card !== null && card.concern === null;
  useEffect(() => {
    if (chime) {
      sound('card');
    }
  }, [chime]);
  if (!card) {
    return null;
  }
  return (
    <View style={styles.block}>
      {/* The card landing is the session's one moment of delight. */}
      <PopIn>
        <ClarityCardView card={card} />
      </PopIn>
      {current ? (
        <>
          {/* Taken from their own words when they said it; otherwise theirs to choose, or leave. */}
          <View style={styles.block}>
            <ThemedText variant="label">
              {session.nextStep ? 'Your next step' : 'Choose a next step, if you like'}
            </ThemedText>
            <NextStepList
              value={session.nextStep?.kind ?? null}
              onChange={(kind) =>
                setNextStep({
                  kind,
                  note: session.nextStep?.kind === kind ? session.nextStep.note : '',
                })
              }
            />
          </View>
          <Button
            testID="save-card"
            label="Save card"
            icon="bookmark-outline"
            haptic="success"
            sound={card.concern ? undefined : 'done'}
            onPress={chatGuide.saveCard}
          />
          <Button
            testID="finish-without-saving"
            variant="quiet"
            label="Finish without saving"
            onPress={chatGuide.finishWithoutSaving}
          />
          <View style={styles.tools}>
            <Button
              testID="edit-card"
              variant="quiet"
              icon="create-outline"
              label="Make a small edit"
              onPress={() => router.push('/session/edit-card')}
            />
            <FlagButton place="card" />
          </View>
        </>
      ) : null}
    </View>
  );
}

function Done() {
  const router = useRouter();
  const { colors } = useTheme();
  const savedId = useSessionStore((state) => state.savedId);
  const nextStep = useSessionStore((state) => state.nextStep);
  const offerReminder = usePreferencesStore((state) => state.revisitReminders);
  const saysSomething = nextStep !== null && SAYS_SOMETHING.includes(nextStep.kind);
  return (
    <View style={styles.block}>
      {savedId ? (
        <View style={styles.saved}>
          <Icon name="checkmark-circle" size={18} color="primary" />
          <ThemedText testID="saved-note" variant="label" color="primary">
            Saved to History
          </ThemedText>
        </View>
      ) : null}
      {savedId && offerReminder ? <ReminderPicker reflectionId={savedId} /> : null}
      {saysSomething ? (
        <View style={[styles.say, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText variant="label">Not sure how to say it?</ThemedText>
          <Button
            testID="say-it"
            variant="secondary"
            icon="chatbubble-ellipses-outline"
            label="Help me say it"
            onPress={() =>
              router.push(savedId ? { pathname: '/say-it', params: { id: savedId } } : '/say-it')
            }
          />
        </View>
      ) : null}
      <Button
        testID="chat-done"
        label="Done"
        haptic="success"
        onPress={() => {
          // The next visit to Chat starts fresh.
          useSessionStore.getState().reset();
          chatGuide.openConversation();
          router.navigate('/');
        }}
      />
    </View>
  );
}

function Support() {
  const help = localHelp();
  return (
    <View style={styles.block}>
      <HelplineList helplines={help.crisis} />
      {needsEmergencyNote(help, help.crisis) ? (
        <ThemedText variant="caption" color="textMuted">
          {help.emergency}
        </ThemedText>
      ) : null}
      <Button
        testID="support-new-chat"
        variant="secondary"
        label="Start a new chat"
        onPress={() => {
          useSessionStore.getState().reset();
          chatGuide.openConversation();
        }}
      />
    </View>
  );
}

/** What the person settled on in a finished step, in one line. Null for steps that don't fold. */
function useSummary(step: ChatStep): string | null {
  const session = useSessionStore();
  switch (step) {
    case 'feelings':
      return (
        [
          ...session.feelings.map((id) => FEELINGS[id].label),
          ...session.needs.map((id) => NEEDS[id].label),
        ].join(', ') || 'Nothing picked'
      );
    case 'sort': {
      const known = session.lines.filter((line) => line.side === 'known').length;
      return `${known} known, ${session.lines.length - known} assumed`;
    }
    case 'perspectives':
      return (
        session.clarity?.perspectives.find((_, index) => index === session.perspectiveIndex) ??
        'Nothing picked'
      );
    case 'next-step':
      return session.nextStep ? NEXT_STEPS[session.nextStep.kind].label : 'Nothing picked';
    default:
      return null;
  }
}

/**
 * The step under a guide message. Once it's answered it folds to one line, so the chat reads as
 * a conversation and not a long form. "Change" opens it again until the session is done.
 */
export function StepWidget({ step, current }: { step: ChatStep; current: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const summary = useSummary(step);
  const done = useSessionStore((state) => state.stage === 'done');
  if (current || summary === null) {
    return <StepContent step={step} current={current} />;
  }
  return (
    <View style={styles.block}>
      <View style={[styles.summary, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name="checkmark" size={18} color="primary" />
        <ThemedText
          testID={`summary-${step}`}
          variant="caption"
          numberOfLines={2}
          style={styles.flex}>
          {summary}
        </ThemedText>
        {done ? null : (
          <Button
            testID={`change-${step}`}
            variant="quiet"
            label={open ? 'Close' : 'Change'}
            accessibilityLabel={`${open ? 'Close' : 'Change'}: ${summary}`}
            onPress={() => setOpen(!open)}
          />
        )}
      </View>
      {open && !done ? <StepContent step={step} current={false} /> : null}
    </View>
  );
}

/** The step's choices, with its button while it's the current step. */
function StepContent({ step, current }: { step: ChatStep; current: boolean }) {
  switch (step) {
    case 'concern':
      return <CrisisCard concern="abuse" />;
    case 'feelings':
      return <Feelings current={current} />;
    case 'sort':
      return <Sort current={current} />;
    case 'perspectives':
      return <Perspectives current={current} />;
    case 'next-step':
      return <NextStep current={current} />;
    case 'card':
      return <Card current={current} />;
    case 'done':
      return <Done />;
    case 'support':
      return <Support />;
  }
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.sm + spacing.xs,
  },
  unknowns: {
    gap: spacing.xs,
  },
  question: {
    borderRadius: radius.lg,
    gap: spacing.xs + 2,
    padding: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.md,
  },
  radio: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  tools: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  saved: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  say: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    padding: spacing.md,
  },
  summary: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 48,
    paddingLeft: spacing.md,
  },
  flex: {
    flex: 1,
  },
});
