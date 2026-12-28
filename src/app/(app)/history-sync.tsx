import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCallsStore, useReflectionsStore } from '@/composition/stores';
import { historySync } from '@/composition/use-cases';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { ConfirmButton } from '@/presentation/components/confirm-button';
import { EmojiBadge } from '@/presentation/components/emoji-badge';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { useHistoryStatus } from '@/presentation/features/sync/use-history-sync';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { radius, spacing } from '@/presentation/theme/tokens';

type Step = 'intro' | 'key' | 'restore' | 'start-over' | 'done' | 'manage' | 'waiting';

const UNREACHABLE = 'Couldn’t reach your account. Check your connection and try again.';

function stepFor(status: ReturnType<typeof useHistoryStatus>): Step {
  switch (status) {
    case 'off':
      return 'intro';
    case 'needs-key':
      return 'restore';
    case 'on':
      return 'manage';
    default:
      return 'waiting';
  }
}

/** The recovery key in two lines of three groups, so it fits a narrow phone. */
function KeyBox({ value }: { value: string }) {
  const { colors } = useTheme();
  const groups = value.split('-');
  return (
    <View
      testID="recovery-key"
      accessible
      accessibilityLabel={`Recovery key: ${value.split('').join(' ')}`}
      style={[styles.keyBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <ThemedText variant="code" selectable style={styles.centered}>
        {groups.slice(0, 3).join('-')}
      </ThemedText>
      <ThemedText variant="code" selectable style={styles.centered}>
        {groups.slice(3).join('-')}
      </ThemedText>
    </View>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      testID="copy-recovery-key"
      variant="secondary"
      icon={copied ? 'checkmark' : 'copy-outline'}
      label={copied ? 'Copied' : 'Copy key'}
      onPress={async () => {
        try {
          await Clipboard.setStringAsync(value);
        } catch {
          return;
        }
        haptic('success');
        setCopied(true);
      }}
    />
  );
}

/**
 * "Your history on every device": saved chats and calls follow the account, end to end
 * encrypted. Turning it on shows a recovery key to save; a new device asks for it once; a lost
 * key means starting over. Opened from Settings or History, and once by itself on a new device
 * whose account keeps a history.
 */
export default function HistorySyncScreen() {
  const router = useRouter();
  const status = useHistoryStatus();
  const saved = useReflectionsStore((state) => state.reflections.length);
  const calls = useCallsStore((state) => state.calls.length);
  const [chosen, setStep] = useState<Step>(() => stepFor(status));
  // Waiting on the account: the step follows as soon as it answers.
  const step = chosen === 'waiting' ? stepFor(status) : chosen;
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  const go = (next: Step) => {
    setProblem(null);
    setStep(next);
  };

  const begin = async () => {
    setBusy(true);
    setProblem(null);
    const key = await historySync.prepare().catch(() => null);
    setBusy(false);
    if (!key) {
      setProblem(UNREACHABLE);
      return;
    }
    setRecoveryKey(key);
    go('key');
  };

  const confirm = async () => {
    setBusy(true);
    setProblem(null);
    const result = await historySync.confirm();
    setBusy(false);
    if (result === 'on') {
      haptic('success');
      go('done');
    } else if (result === 'taken') {
      setRecoveryKey(null);
      setStep('restore');
      setProblem('Another device turned this on first. Enter the key it showed you.');
    } else {
      setProblem(UNREACHABLE);
    }
  };

  const restore = async () => {
    setBusy(true);
    setProblem(null);
    const result = await historySync.restore(typed);
    setBusy(false);
    if (result === 'on') {
      haptic('success');
      setTyped('');
      go('done');
    } else {
      setProblem(
        result === 'wrong-key' ? 'That key doesn’t fit. Check it and try again.' : UNREACHABLE,
      );
    }
  };

  const turnOff = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await historySync.wipe();
      setShowKey(false);
      go('intro');
    } catch {
      setProblem(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  const close = <IconButton icon="close" label="Close" onPress={() => router.back()} />;
  const note = problem ? <AuthNote text={problem} /> : null;

  if (step === 'waiting') {
    return (
      <AppScreen
        ambient={false}
        left={close}
        footer={
          status === 'unreachable' ? (
            <Button testID="history-retry" label="Try again" onPress={() => historySync.retry()} />
          ) : undefined
        }>
        <FadeIn order={0} style={styles.top}>
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            {status === 'unreachable' ? 'Couldn’t reach your account' : 'Checking your account…'}
          </ThemedText>
          {status === 'unreachable' ? (
            <ThemedText color="textMuted" style={styles.centered}>
              Check your connection, then try again.
            </ThemedText>
          ) : null}
        </FadeIn>
      </AppScreen>
    );
  }

  if (step === 'key' && recoveryKey) {
    return (
      <AppScreen
        ambient={false}
        left={close}
        footer={
          <View style={styles.footer}>
            {note}
            <Button
              testID="saved-recovery-key"
              label={busy ? 'Turning it on…' : 'I’ve saved it'}
              haptic="confirm"
              disabled={busy}
              onPress={() => void confirm()}
            />
          </View>
        }>
        <FadeIn order={0} style={styles.top}>
          <EmojiBadge emoji="🔑" tint="butter" />
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            Save your recovery key
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            You’ll enter it once on each new device. Without it, nobody can open your history, not
            even us.
          </ThemedText>
        </FadeIn>
        <FadeIn order={1} style={styles.part}>
          <KeyBox value={recoveryKey} />
          <CopyButton value={recoveryKey} />
        </FadeIn>
      </AppScreen>
    );
  }

  if (step === 'restore') {
    return (
      <AppScreen
        ambient={false}
        keyboard
        left={close}
        footer={
          <View style={styles.footer}>
            {note}
            <Button
              testID="restore-history"
              label={busy ? 'Opening…' : 'Open my history'}
              haptic="confirm"
              disabled={busy || typed.trim().length === 0}
              onPress={() => void restore()}
            />
          </View>
        }>
        <FadeIn order={0} style={styles.top}>
          <EmojiBadge emoji="🔑" tint="butter" />
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            Bring your history here
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            Enter the recovery key you saved when you turned it on.
          </ThemedText>
        </FadeIn>
        <FadeIn order={1} style={styles.part}>
          <AuthField
            testID="recovery-key-input"
            label="Recovery key"
            placeholder="24 letters and numbers"
            autoCapitalize="characters"
            autoComplete="off"
            textContentType="none"
            returnKeyType="done"
            value={typed}
            onChangeText={(text) => {
              setProblem(null);
              setTyped(text);
            }}
            onSubmitEditing={() => void restore()}
          />
          <Button
            testID="lost-recovery-key"
            variant="quiet"
            label="I can’t find my key"
            onPress={() => go('start-over')}
          />
        </FadeIn>
      </AppScreen>
    );
  }

  if (step === 'start-over') {
    return (
      <AppScreen
        ambient={false}
        left={<IconButton icon="arrow-back" label="Back" onPress={() => go('restore')} />}>
        <FadeIn order={0} style={styles.top}>
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            Start over without it?
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            Your old history can’t be opened without the key, so it’s deleted. What’s on this device
            stays.
          </ThemedText>
        </FadeIn>
        <FadeIn order={1} style={styles.part}>
          <ConfirmButton
            testID="start-over"
            label={busy ? 'Starting over…' : 'Start over'}
            confirmLabel="Tap again to delete the old history"
            onConfirm={() => void begin()}
          />
          {note}
        </FadeIn>
      </AppScreen>
    );
  }

  if (step === 'done') {
    return (
      <AppScreen
        ambient={false}
        centered
        left={close}
        footer={<Button testID="history-done" label="Done" onPress={() => router.back()} />}>
        <FadeIn order={0} style={styles.top}>
          <EmojiBadge emoji="✨" tint="mint" />
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            Your history is on
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            It’ll be here whenever you log in, on any device.
          </ThemedText>
        </FadeIn>
      </AppScreen>
    );
  }

  if (step === 'manage') {
    const key = historySync.recoveryKey();
    return (
      <AppScreen
        ambient={false}
        left={close}
        footer={<Button testID="history-done" label="Done" onPress={() => router.back()} />}>
        <FadeIn order={0} style={styles.top}>
          <EmojiBadge emoji="🔐" tint="mint" />
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            Your history is on
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            {`${saved} saved ${saved === 1 ? 'chat' : 'chats'} and ${calls} ${calls === 1 ? 'call' : 'calls'}, encrypted so only you can read them.`}
          </ThemedText>
        </FadeIn>
        <FadeIn order={1} style={styles.part}>
          {key && showKey ? (
            <>
              <KeyBox value={key} />
              <CopyButton value={key} />
            </>
          ) : key ? (
            <Button
              testID="show-recovery-key"
              variant="secondary"
              label="Show my recovery key"
              onPress={() => setShowKey(true)}
            />
          ) : null}
          <ConfirmButton
            testID="turn-off-history"
            label={busy ? 'Turning it off…' : 'Turn it off'}
            confirmLabel="Tap again to remove it from your account"
            onConfirm={() => void turnOff()}
          />
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            Turning it off keeps everything on this device.
          </ThemedText>
          {note}
        </FadeIn>
      </AppScreen>
    );
  }

  return (
    <AppScreen
      ambient={false}
      left={close}
      footer={
        <View style={styles.footer}>
          {note}
          <Button
            testID="turn-on-history"
            label={busy ? 'One moment…' : 'Turn it on'}
            haptic="confirm"
            disabled={busy}
            onPress={() => void begin()}
          />
        </View>
      }>
      <FadeIn order={0} style={styles.top}>
        <EmojiBadge emoji="🔐" tint="mint" />
        <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
          Your history on every device
        </ThemedText>
        <ThemedText color="textMuted" style={styles.centered}>
          Log in anywhere and find your saved chats and calls, encrypted so only you can read them.
        </ThemedText>
      </FadeIn>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  top: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  part: {
    gap: spacing.sm,
  },
  footer: {
    gap: spacing.sm,
  },
  keyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  centered: {
    textAlign: 'center',
  },
});
