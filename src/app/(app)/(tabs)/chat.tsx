import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  type TextInputInstance,
  View,
} from 'react-native';

import { useOnboardingStore, usePlansStore, useSessionStore } from '@/composition/stores';
import { chatGuide } from '@/composition/use-cases';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { startersFor } from '@/domain/clarity/starters';
import type { Stage } from '@/domain/clarity/types';
import { FREE_SESSIONS_PER_MONTH, freeSessionsLeft, limitResetsOn } from '@/domain/plans/plans';
import { FRESH_AFTER_MS } from '@/domain/session/session';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { Chip } from '@/presentation/components/chip';
import { ThemedText } from '@/presentation/components/themed-text';
import { CallButton } from '@/presentation/features/calls/components/call-button';
import { SessionLimit } from '@/presentation/features/plans/components/session-limit';
import { ChatComposer } from '@/presentation/features/reflect/components/chat/chat-composer';
import { MessageBubble } from '@/presentation/features/reflect/components/chat/message-bubble';
import { NewChatButton } from '@/presentation/features/reflect/components/chat/new-chat-button';
import { PrivacyNote } from '@/presentation/features/reflect/components/chat/privacy-note';
import { SessionSteps } from '@/presentation/features/reflect/components/chat/session-steps';
import { StarterPrompts } from '@/presentation/features/reflect/components/chat/starter-prompts';
import { StepWidget } from '@/presentation/features/reflect/components/chat/step-widget';
import { ThinkingBubble } from '@/presentation/features/reflect/components/chat/thinking-bubble';
import { TimeMark } from '@/presentation/features/reflect/components/chat/time-mark';
import { useTheme } from '@/presentation/hooks/use-theme';
import { maxContentWidth, radius, spacing } from '@/presentation/theme/tokens';

// Short enough for one line beside the photo and mic buttons, even on a small phone.
const PLACEHOLDERS: Partial<Record<Stage, string>> = {
  share: 'Type or tap the mic…',
  talk: 'Type or tap the mic…',
  'follow-up': 'Type your answer…',
  feelings: 'Or in your own words…',
  sort: 'Anything to add?',
  perspectives: 'Or say which fits…',
  'next-step': 'Or in your own words…',
};

/**
 * Something the chat does on its own, such as opening or greeting someone back. If it fails, the
 * chat simply stays as it is: there's nothing for the person to retry.
 */
function quietly(action: () => void) {
  try {
    action();
  } catch {
    // The chat carries on as it was.
  }
}

/**
 * The Chat tab: the Clarity Session as one guided chat. The guide talks the situation through a
 * step at a time: it reflects feelings and needs, separates what's known from what's assumed,
 * offers a few other ways to see it, and lets the person choose their next step. Every step can
 * be answered in their own words or with a tap, and it ends at the Clarity Card. The
 * conversation stays while the app is open, and "New chat" clears it. Coming back after a couple
 * of hours, the guide starts afresh, or asks whether to pick up an unsaved talk.
 */
export default function ChatTab() {
  const router = useRouter();
  const { colors } = useTheme();
  const { fresh } = useLocalSearchParams<{ fresh?: string }>();
  const messages = useSessionStore((state) => state.messages);
  const stage = useSessionStore((state) => state.stage);
  const busy = useSessionStore((state) => state.busy);
  const counted = useSessionStore((state) => state.counted);
  const savedId = useSessionStore((state) => state.savedId);
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const resetsOn = usePlansStore((state) => limitResetsOn(state));
  const interests = useOnboardingStore((state) => state.interests);
  const draft = useSessionStore((state) => state.draft);
  const setDraft = useSessionStore((state) => state.setDraft);
  const startersHidden = useSessionStore((state) => state.startersHidden);
  const input = useRef<TextInputInstance>(null);
  // Set once, after a starter prompt goes in the box, so the cursor lands at its end.
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>();
  const scroll = useRef<ScrollViewInstance>(null);
  const shownAt = useRef('');
  const newestY = useRef(0);

  // Something unexpected went wrong. The AI being out of reach isn't this: the guide says that
  // itself. This is for anything else, said plainly, with the person's words kept.
  const [problem, setProblem] = useState(false);

  /**
   * Runs something the person asked for, catching anything that goes wrong so the chat never
   * stops working, and says so.
   */
  const safely = useCallback(async (action: () => unknown) => {
    try {
      setProblem(false);
      await action();
    } catch {
      setProblem(true);
    }
  }, []);

  // Home's "Start a chat" begins again once the last chat is finished.
  useEffect(() => {
    quietly(() => {
      const state = useSessionStore.getState();
      const finished = state.stage === 'done' || state.stage === 'support';
      if (state.messages.length === 0 || (fresh && finished)) {
        state.reset();
        chatGuide.openConversation();
      }
    });
  }, [fresh]);

  // Each time the chat comes into view, or the app comes back to the front on it.
  useFocusEffect(
    useCallback(() => {
      quietly(() => chatGuide.welcome(new Date()));
      const watch = AppState.addEventListener('change', (now) => {
        if (now === 'active') {
          quietly(() => chatGuide.welcome(new Date()));
        }
      });
      return () => watch.remove();
    }, []),
  );

  const send = async () => {
    const text = draft.trim();
    if (!text || busy) {
      return;
    }
    setDraft('');
    setProblem(false);
    try {
      await chatGuide.reply(text);
    } catch {
      // Their words go back in the box, so nothing is lost.
      if (!useSessionStore.getState().draft) {
        setDraft(text);
      }
      setProblem(true);
    }
  };

  const hasReplied = messages.some((message) => message.from === 'you');
  const lastYours = messages.findLastIndex((message) => message.from === 'you');
  const asking = messages.at(-1)?.returning === 'ask';
  // A new session can't start once the month's free ones are used. Saved chats stay open.
  const outOfSessions = stage === 'share' && !counted && left <= 0;
  const placeholder = PLACEHOLDERS[stage];
  // Only in a new chat with nothing written yet, until they type or hide them.
  const starters =
    stage === 'share' && !hasReplied && !draft && !startersHidden && !busy
      ? startersFor(interests)
      : [];

  /** A starter prompt goes in the box, with the cursor at its end, ready to change. Never sent. */
  const pickStarter = (text: string) => {
    setDraft(text);
    setSelection({ start: text.length, end: text.length });
    requestAnimationFrame(() => input.current?.focus());
  };

  /** Typing, or talking or adding a photo, puts the starter prompts away for this chat. */
  const write = (text: string) => {
    if (text.length > 0 && !useSessionStore.getState().startersHidden) {
      useSessionStore.getState().hideStarters();
    }
    setDraft(text);
  };

  let footer: React.ReactNode = null;
  if (outOfSessions && !ENABLE_PLUS_PURCHASES) {
    footer = <SessionLimit resetsOn={resetsOn} />;
  } else if (outOfSessions) {
    // Kept for when Plus can be bought (docs/plans.md).
    footer = (
      <View style={[styles.gate, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ThemedText variant="label">
          You’ve used this month’s {FREE_SESSIONS_PER_MONTH} free sessions
        </ThemedText>
        <ThemedText variant="caption" color="textMuted">
          Your saved chats are always yours to open in History.
        </ThemedText>
        <Button
          testID="chat-plans"
          variant="secondary"
          label="See plans"
          onPress={() => router.push({ pathname: '/plans', params: { reason: 'limit' } })}
        />
      </View>
    );
  } else if (placeholder) {
    footer = (
      <ChatComposer
        inputRef={input}
        selection={selection}
        onSelectionChange={() => setSelection(undefined)}
        value={draft}
        onChange={write}
        onSend={() => void send()}
        placeholder={placeholder}
        disabled={busy}
        extra={
          problem ? (
            <View accessibilityRole="alert" testID="chat-problem" style={styles.problem}>
              <ThemedText variant="caption" color="textMuted">
                Something went wrong. Your words are in the box, so try sending again.
              </ThemedText>
            </View>
          ) : stage === 'talk' && !busy ? (
            <View style={styles.chips}>
              <Chip
                testID="make-my-card"
                label="Make my card"
                selected={false}
                onSelect={() => void safely(() => chatGuide.makeCard())}
              />
            </View>
          ) : stage === 'follow-up' ? (
            <View style={styles.chips}>
              <Chip
                testID="chat-skip"
                label="Skip this question"
                selected={false}
                onSelect={() => void safely(() => chatGuide.skipQuestion())}
              />
            </View>
          ) : starters.length > 0 ? (
            <StarterPrompts
              prompts={starters}
              onPick={pickStarter}
              onDismiss={() => useSessionStore.getState().hideStarters()}
            />
          ) : null
        }
      />
    );
  }

  return (
    <AppScreen
      tab
      keyboard
      scroll={false}
      ambient={false}
      center={
        hasReplied || draft.trim() ? (
          <NewChatButton confirm={!savedId && (hasReplied || draft.trim().length > 0)} />
        ) : null
      }
      right={<CallButton />}
      footer={footer}>
      {hasReplied ? <SessionSteps stage={stage} /> : null}
      <ScrollView
        ref={scroll}
        testID="chat-thread"
        contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => {
          // Land on the start of the newest message, so a tall step never pushes its own question
          // off the screen. Stay put while someone edits an earlier step.
          const at = `${messages.length} ${stage}`;
          if (at !== shownAt.current) {
            shownAt.current = at;
            requestAnimationFrame(() =>
              scroll.current?.scrollTo({ y: newestY.current, animated: true }),
            );
          }
        }}>
        <View style={styles.column}>
          <PrivacyNote />
          {messages.map((message, index) => {
            const before = messages[index - 1]?.at;
            const marked =
              message.at !== undefined &&
              (index === 0 || before === undefined || message.at - before >= FRESH_AFTER_MS);
            return (
              <View
                key={message.id}
                onLayout={
                  index === messages.length - 1
                    ? (event) => {
                        newestY.current = event.nativeEvent.layout.y;
                      }
                    : undefined
                }
                style={styles.item}>
                {marked && message.at !== undefined ? <TimeMark at={message.at} /> : null}
                <MessageBubble
                  message={message}
                  read={index === lastYours && (busy || index < messages.length - 1)}
                />
                {message.step ? (
                  <StepWidget step={message.step} current={message.step === stage} />
                ) : null}
                {asking && index === messages.length - 1 ? (
                  <View style={styles.chips}>
                    <Chip
                      testID="welcome-keep-going"
                      label="Keep going"
                      selected={false}
                      onSelect={() => void safely(() => chatGuide.carryOn())}
                    />
                    <Chip
                      testID="welcome-start-fresh"
                      label="Start fresh"
                      selected={false}
                      onSelect={() => void safely(() => chatGuide.startFresh(new Date()))}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
          {busy ? <ThinkingBubble /> : null}
        </View>
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  thread: {
    flexGrow: 1,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  column: {
    alignSelf: 'center',
    gap: spacing.md + spacing.xs,
    maxWidth: maxContentWidth,
    width: '100%',
  },
  item: {
    gap: spacing.sm + spacing.xs,
  },
  problem: {
    paddingHorizontal: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  gate: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    padding: spacing.md,
  },
});
