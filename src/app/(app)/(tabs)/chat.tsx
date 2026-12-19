import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { SettingsButton } from '@/components/settings-button';
import { ThemedText } from '@/components/themed-text';
import { CallButton } from '@/features/calls/components/call-button';
import { useOnboardingStore } from '@/features/onboarding/store';
import { freeSessionsLeft, FREE_SESSIONS_PER_MONTH, usePlansStore } from '@/features/plans/store';
import { ChatComposer } from '@/features/reflect/components/chat/chat-composer';
import { MessageBubble } from '@/features/reflect/components/chat/message-bubble';
import { NewChatButton } from '@/features/reflect/components/chat/new-chat-button';
import { StepWidget } from '@/features/reflect/components/chat/step-widget';
import { ThinkingBubble } from '@/features/reflect/components/chat/thinking-bubble';
import { DemoBadge } from '@/features/reflect/components/demo-badge';
import { startersFor } from '@/features/reflect/flow';
import { chatGuide } from '@/features/reflect/guide';
import { useSessionStore } from '@/features/reflect/session-store';
import { STARTERS } from '@/features/reflect/taxonomy';
import type { Stage } from '@/features/reflect/types';
import { useTheme } from '@/hooks/use-theme';
import { maxContentWidth, radius, spacing } from '@/theme/tokens';

// Short enough for one line beside the photo and mic buttons, even on a small phone.
const PLACEHOLDERS: Partial<Record<Stage, string>> = {
  share: 'Type or tap the mic…',
  'follow-up': 'Type your answer…',
  feelings: 'Or in your own words…',
  sort: 'Anything to add?',
  perspectives: 'Or say which fits…',
  'next-step': 'Or in your own words…',
};

/**
 * The Chat tab: the Clarity Session as one guided chat. The guide talks the situation through a
 * step at a time: it reflects feelings and needs, separates what's known from what's assumed,
 * offers a few other ways to see it, and lets the person choose their next step. Every step can
 * be answered in their own words or with a tap, and it ends at the Clarity Card. The
 * conversation stays while the app is open, and "New chat" clears it.
 */
export default function ChatTab() {
  const router = useRouter();
  const { colors } = useTheme();
  const { prompt, fresh } = useLocalSearchParams<{ prompt?: string; fresh?: string }>();
  const messages = useSessionStore((state) => state.messages);
  const stage = useSessionStore((state) => state.stage);
  const busy = useSessionStore((state) => state.busy);
  const counted = useSessionStore((state) => state.counted);
  const savedId = useSessionStore((state) => state.savedId);
  const interests = useOnboardingStore((state) => state.interests);
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const draft = useSessionStore((state) => state.draft);
  const setDraft = useSessionStore((state) => state.setDraft);
  const scroll = useRef<ScrollViewInstance>(null);
  const shownCount = useRef(0);

  // Home's "Start a clarity session" begins again once the last chat is finished, and its prompts
  // start the words off.
  useEffect(() => {
    const state = useSessionStore.getState();
    const finished = state.stage === 'done' || state.stage === 'support';
    if (state.messages.length === 0 || (fresh && finished)) {
      state.reset();
      chatGuide.openConversation();
    }
    const starter = STARTERS[Number(prompt)]?.starter;
    const current = useSessionStore.getState();
    if (starter && !current.messages.some((message) => message.from === 'you')) {
      current.setDraft(starter);
    }
  }, [fresh, prompt]);

  const send = async () => {
    const text = draft.trim();
    if (!text || busy) {
      return;
    }
    setDraft('');
    await chatGuide.reply(text);
  };

  const hasReplied = messages.some((message) => message.from === 'you');
  // A new session can't start once the month's free ones are used. Saved chats stay open.
  const outOfSessions = stage === 'share' && !counted && left <= 0;
  const placeholder = PLACEHOLDERS[stage];

  let footer: React.ReactNode = null;
  if (outOfSessions) {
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
        value={draft}
        onChange={setDraft}
        onSend={() => void send()}
        placeholder={placeholder}
        disabled={busy}
        extra={
          stage === 'follow-up' ? (
            <View style={styles.chips}>
              <Chip
                testID="chat-skip"
                label="Skip this question"
                selected={false}
                onSelect={() => void chatGuide.skipQuestion()}
              />
            </View>
          ) : stage === 'share' && !hasReplied && !draft ? (
            <View style={styles.chips}>
              {startersFor(interests).map((index) => (
                <Chip
                  key={STARTERS[index].prompt}
                  testID={`starter-${index}`}
                  label={STARTERS[index].prompt}
                  selected={false}
                  onSelect={() => setDraft(STARTERS[index].starter)}
                />
              ))}
            </View>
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
      left={<SettingsButton />}
      center={
        hasReplied || draft.trim() ? (
          <NewChatButton confirm={!savedId && (hasReplied || draft.trim().length > 0)} />
        ) : null
      }
      right={<CallButton />}
      footer={footer}>
      <ScrollView
        ref={scroll}
        testID="chat-thread"
        contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => {
          // Follow the conversation as it grows, but not while someone edits an earlier step.
          if (messages.length !== shownCount.current) {
            shownCount.current = messages.length;
            scroll.current?.scrollToEnd({ animated: true });
          }
        }}>
        <View style={styles.column}>
          <DemoBadge />
          {messages.map((message) => (
            <View key={message.id} style={styles.item}>
              <MessageBubble message={message} />
              {message.step ? (
                <StepWidget step={message.step} current={message.step === stage} />
              ) : null}
            </View>
          ))}
          {busy ? <ThinkingBubble /> : null}
          {stage === 'share' && !hasReplied ? (
            <ThemedText variant="caption" color="textMuted" style={styles.private}>
              Private. Nothing is saved unless you choose to.
            </ThemedText>
          ) : null}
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
    gap: spacing.md,
    maxWidth: maxContentWidth,
    width: '100%',
  },
  item: {
    gap: spacing.sm + spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  private: {
    paddingHorizontal: spacing.xs,
  },
  gate: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    padding: spacing.md,
  },
});
