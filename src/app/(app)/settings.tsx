import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { ConfirmButton } from '@/components/confirm-button';
import { FadeIn } from '@/components/fade-in';
import { Icon, type IconName } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { useCallsStore } from '@/features/calls/store';
import { useFeedbackStore } from '@/features/feedback/store';
import { canUseBiometrics, useLockStore } from '@/features/lock/store';
import { useOnboardingStore } from '@/features/onboarding/store';
import { freeSessionsLeft, FREE_SESSIONS_PER_MONTH, usePlansStore } from '@/features/plans/store';
import { usePreferencesStore } from '@/features/preferences/store';
import { reflectionEngine } from '@/features/reflect/engine';
import { sampleReflections } from '@/features/reflections/samples';
import { useReflectionsStore } from '@/features/reflections/store';
import { cancelRevisit } from '@/features/revisit/schedule';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

function Row({
  icon,
  label,
  detail,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={[styles.row, { backgroundColor: colors.surface }]}>
      <Icon name={icon} size={20} color="primary" />
      <View style={styles.flex}>
        <ThemedText variant="label">{label}</ThemedText>
        {detail ? (
          <ThemedText variant="caption" color="textMuted">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <Icon name="chevron-forward" size={18} color="textMuted" />
    </PressableScale>
  );
}

function ToggleRow({
  icon,
  label,
  detail,
  value,
  onChange,
  testID,
}: {
  icon: IconName;
  label: string;
  detail: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.surface }]}>
      <Icon name={icon} size={20} color="primary" />
      <View style={styles.flex}>
        <ThemedText variant="label">{label}</ThemedText>
        <ThemedText variant="caption" color="textMuted">
          {detail}
        </ThemedText>
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
      />
    </View>
  );
}

function Section({
  title,
  children,
  order,
}: {
  title: string;
  children: React.ReactNode;
  order: number;
}) {
  return (
    <FadeIn order={order} style={styles.section}>
      <ThemedText variant="overline" color="textMuted" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </FadeIn>
  );
}

/** Settings: privacy on a shared phone, reminders, the plan, help, and your data. */
export default function SettingsScreen() {
  const router = useRouter();
  const lockEnabled = useLockStore((state) => state.enabled);
  const biometrics = useLockStore((state) => state.biometrics);
  const setBiometrics = useLockStore((state) => state.setBiometrics);
  const reminders = usePreferencesStore((state) => state.revisitReminders);
  const setReminders = usePreferencesStore((state) => state.setRevisitReminders);
  const reflections = useReflectionsStore((state) => state.reflections);
  const callCount = useCallsStore((state) => state.calls.length);
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const withdrawPrivacy = useOnboardingStore((state) => state.withdrawPrivacy);
  const resetOnboarding = useOnboardingStore((state) => state.reset);
  const [hasBiometrics, setHasBiometrics] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [callsCleared, setCallsCleared] = useState(false);

  useEffect(() => {
    canUseBiometrics().then(setHasBiometrics);
  }, []);

  const cancelAllReminders = () => {
    for (const reflection of useReflectionsStore.getState().reflections) {
      void cancelRevisit(reflection.reminder?.notificationId);
    }
  };

  return (
    <AppScreen left={<BackButton />}>
      <FadeIn order={0}>
        <ThemedText variant="title" accessibilityRole="header">
          Settings
        </ThemedText>
      </FadeIn>

      <Section title="PRIVACY" order={1}>
        <ToggleRow
          testID="lock-switch"
          icon="lock-closed-outline"
          label="App lock"
          detail="A PIN keeps your cards private on a shared phone"
          value={lockEnabled}
          onChange={(on) =>
            router.push({ pathname: '/app-lock', params: { mode: on ? 'set' : 'off' } })
          }
        />
        {lockEnabled && hasBiometrics ? (
          <ToggleRow
            testID="biometrics-switch"
            icon="finger-print"
            label="Unlock with Face ID or fingerprint"
            detail="Your PIN still works too"
            value={biometrics}
            onChange={(on) => void setBiometrics(on)}
          />
        ) : null}
        <Row
          testID="open-privacy"
          icon="document-text-outline"
          label="Privacy notice"
          detail="What’s kept, where, and which AI reads your words"
          onPress={() => router.push('/privacy-notice')}
        />
      </Section>

      <Section title="REMINDERS" order={2}>
        <ToggleRow
          testID="reminders-switch"
          icon="notifications-outline"
          label="Revisit reminders"
          detail="Offered after you save a card. Only when you ask, never at night."
          value={reminders}
          onChange={(on) => {
            setReminders(on);
            if (!on) {
              cancelAllReminders();
              for (const reflection of useReflectionsStore.getState().reflections) {
                if (reflection.reminder) {
                  useReflectionsStore.getState().setReminder(reflection.id, null);
                }
              }
            }
          }}
        />
      </Section>

      <Section title="PLAN" order={3}>
        <Row
          testID="open-plans"
          icon="sparkles-outline"
          label="Free plan"
          detail={`${left} of ${FREE_SESSIONS_PER_MONTH} sessions left this month`}
          onPress={() => router.push('/plans')}
        />
      </Section>

      <Section title="HELP" order={4}>
        <Row
          testID="open-help"
          icon="help-buoy-outline"
          label="Need help now?"
          detail="Free, confidential lines you can reach any time"
          onPress={() => router.push('/help')}
        />
      </Section>

      <Section title="YOUR DATA" order={5}>
        <ThemedText variant="caption" color="textMuted">
          {cleared
            ? 'All saved chats deleted.'
            : `${reflections.length} saved ${reflections.length === 1 ? 'chat' : 'chats'} and ${callCount} ${callCount === 1 ? 'call' : 'calls'}, encrypted on this phone.`}
        </ThemedText>
        <ConfirmButton
          testID="delete-all"
          label="Delete all saved chats"
          confirmLabel="Tap again to delete every saved chat"
          onConfirm={() => {
            cancelAllReminders();
            useReflectionsStore.getState().clear();
            setCleared(true);
          }}
        />
        <ConfirmButton
          testID="delete-calls"
          label={callsCleared ? 'All calls deleted' : 'Delete all calls'}
          confirmLabel="Tap again to delete every call and transcript"
          onConfirm={() => {
            useCallsStore.getState().clear();
            setCallsCleared(true);
          }}
        />
        <ConfirmButton
          testID="delete-everything"
          label="Delete everything"
          confirmLabel="Tap again to delete it all"
          onConfirm={() => {
            cancelAllReminders();
            useReflectionsStore.getState().clear();
            useCallsStore.getState().clear();
            useFeedbackStore.getState().clear();
            usePlansStore.getState().reset();
            usePreferencesStore.getState().reset();
            void useLockStore.getState().disable();
            // Onboarding resets last; the route guards then open the welcome screen.
            resetOnboarding();
          }}
        />
        <ThemedText variant="caption" color="textMuted">
          Delete everything removes your saved chats, calls, feedback, app lock and settings from
          this phone.
        </ThemedText>
        <ConfirmButton
          testID="withdraw-consent"
          label="Withdraw consent"
          confirmLabel="Tap again to withdraw"
          onConfirm={withdrawPrivacy}
        />
      </Section>

      {__DEV__ ? (
        <Section title="DEVELOPER" order={6}>
          <Button
            variant="secondary"
            label="Add sample cards"
            onPress={() => sampleReflections().forEach(useReflectionsStore.getState().add)}
          />
          <Button
            variant="secondary"
            label="Reset free sessions"
            onPress={() => usePlansStore.getState().reset()}
          />
          <Button variant="secondary" label="Restart onboarding" onPress={resetOnboarding} />
        </Section>
      ) : null}

      <ThemedText variant="caption" color="textMuted" style={styles.version}>
        Nobody Gets Me · v{Constants.expoConfig?.version ?? '1.0.0'}
        {reflectionEngine.kind === 'demo' ? ' · demo AI' : ''}
      </ThemedText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  row: {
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
  version: {
    textAlign: 'center',
  },
});
