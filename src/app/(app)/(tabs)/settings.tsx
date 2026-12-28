import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { auth, deleteAccount, logOut } from '@/composition/auth';
import { reflectionEngine } from '@/composition/backend';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { canUseBiometrics } from '@/composition/device';
import {
  useCallsStore,
  useLockStore,
  useOnboardingStore,
  usePlansStore,
  usePreferencesStore,
  useReflectionsStore,
} from '@/composition/stores';
import { deleteEverything, eveningCall, onboarding, savedCards } from '@/composition/use-cases';
import { voiceLabel } from '@/domain/calls/voices';
import { sampleReflections } from '@/domain/cards/samples';
import { INTERESTS } from '@/domain/clarity/taxonomy';
import { DEFAULT_SUPPORT_MODE } from '@/domain/onboarding/types';
import { FREE_TRIAL_SESSIONS, freeSessionsLeft } from '@/domain/plans/plans';
import { DEFAULT_EVENING_TIME, eveningLabel } from '@/domain/reminders/evening';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { ConfirmButton } from '@/presentation/components/confirm-button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { Toggle } from '@/presentation/components/toggle';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { CallButton } from '@/presentation/features/calls/components/call-button';
import { EveningTimes } from '@/presentation/features/calls/components/evening-times';
import { DELETE_PROBLEM } from '@/presentation/features/onboarding/components/save-problem';
import { SUPPORT_OPTIONS } from '@/presentation/features/onboarding/content';
import { useEntitlement } from '@/presentation/features/plans/use-entitlement';
import { HistoryRow } from '@/presentation/features/sync/components/history-row';
import { useHistoryStatus } from '@/presentation/features/sync/use-history-sync';
import { useAccountDeletion, useAuthUser } from '@/presentation/hooks/use-auth';
import { useTheme } from '@/presentation/hooks/use-theme';
import { sound } from '@/presentation/lib/sounds';
import { radius, spacing } from '@/presentation/theme/tokens';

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
      <Toggle testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange} />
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
  const sounds = usePreferencesStore((state) => state.sounds);
  const setSounds = usePreferencesStore((state) => state.setSounds);
  const callVoice = usePreferencesStore((state) => state.callVoice);
  const evening = usePreferencesStore((state) => state.eveningCall);
  const [eveningBlocked, setEveningBlocked] = useState(false);
  const reflections = useReflectionsStore((state) => state.reflections);
  const callCount = useCallsStore((state) => state.calls.length);
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const plan = useEntitlement();
  const interests = useOnboardingStore((state) => state.interests);
  const supportMode = useOnboardingStore((state) => state.supportMode);
  const resetOnboarding = useOnboardingStore((state) => state.reset);
  const [hasBiometrics, setHasBiometrics] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [callsCleared, setCallsCleared] = useState(false);
  const user = useAuthUser();
  const historyOn = useHistoryStatus() === 'on';
  const deleting = useAccountDeletion() === 'working';
  const { colors } = useTheme();
  const [accountProblem, setAccountProblem] = useState<string | null>(null);
  // Deleting everything, or withdrawing consent, couldn't reach the account, so nothing changed.
  const [dataProblem, setDataProblem] = useState<string | null>(null);

  // The tab stays mounted, so each visit starts fresh: no old "deleted" notes, and Face ID or a
  // fingerprint set up since the last visit is noticed.
  useFocusEffect(
    useCallback(() => {
      setCleared(false);
      setCallsCleared(false);
      setAccountProblem(null);
      setDataProblem(null);
      setEveningBlocked(false);
      canUseBiometrics().then(setHasBiometrics);
    }, []),
  );

  return (
    <AppScreen tab right={<CallButton />}>
      <FadeIn order={0}>
        <ThemedText variant="title" accessibilityRole="header">
          Settings
        </ThemedText>
      </FadeIn>

      <Section title="ACCOUNT" order={1}>
        <View style={[styles.row, { backgroundColor: colors.surface }]}>
          <Icon name="person-circle-outline" size={20} color="primary" />
          <View style={styles.flex}>
            <ThemedText variant="label">Signed in</ThemedText>
            <ThemedText testID="account-email" variant="caption" color="textMuted">
              {user?.email}
            </ThemedText>
          </View>
        </View>
        <HistoryRow />
        <ThemedText variant="caption" color="textMuted">
          {historyOn
            ? 'Logging out clears this phone. Your history, settings and setup stay with your account.'
            : 'Logging out clears this phone. Your settings and setup stay with your account.'}
        </ThemedText>
        <ConfirmButton
          testID="log-out"
          label="Log out"
          confirmLabel="Tap again to log out and clear this phone"
          onConfirm={() => void logOut()}
        />
        <ConfirmButton
          testID="delete-account"
          label="Delete my account"
          confirmLabel="Tap again to delete your account for good"
          busyLabel={deleting ? 'Deleting your account…' : null}
          onConfirm={() => {
            setAccountProblem(null);
            void deleteAccount().then((result) => {
              if (!result.ok) {
                setAccountProblem(AUTH_ERROR_TEXT[result.error]);
              }
            });
          }}
        />
        {accountProblem ? <AuthNote text={accountProblem} /> : null}
      </Section>

      <Section title="PRIVACY" order={2}>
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

      <Section title="CALLS" order={3}>
        <Row
          testID="open-call-voice"
          icon="mic-outline"
          label="Call voice"
          detail={
            callVoice
              ? voiceLabel(callVoice.style, callVoice.gender)
              : 'You’ll pick one before your first call'
          }
          onPress={() => router.push('/call/voice')}
        />
        <ToggleRow
          testID="evening-switch"
          icon="moon-outline"
          label="Evening call"
          detail={
            evening
              ? `Rings at ${eveningLabel(evening)} to ask how your day went. Answer only if you like.`
              : 'A call at a time you pick, to talk over your day. Off unless you turn it on.'
          }
          value={evening !== null}
          onChange={(on) => {
            setEveningBlocked(false);
            if (on) {
              void eveningCall.turnOn(DEFAULT_EVENING_TIME).then((ok) => setEveningBlocked(!ok));
            } else {
              eveningCall.turnOff();
            }
          }}
        />
        {evening ? (
          <EveningTimes value={evening} onChange={(at) => void eveningCall.turnOn(at)} />
        ) : null}
        {eveningBlocked ? (
          <ThemedText variant="caption" color="textMuted">
            {Platform.OS === 'web'
              ? 'The evening call needs the app on your phone.'
              : 'Notifications are off for this app. Turn them on in your phone’s settings first.'}
          </ThemedText>
        ) : null}
      </Section>

      <Section title="SOUNDS AND REMINDERS" order={4}>
        <ToggleRow
          testID="sounds-switch"
          icon="musical-notes-outline"
          label="Soft sounds"
          detail="A gentle note when a card lands or is saved. Quiet when your phone is on silent."
          value={sounds}
          onChange={(on) => {
            setSounds(on);
            // Turning them on plays one, so it's clear what they're like.
            sound('done');
          }}
        />
        <ToggleRow
          testID="reminders-switch"
          icon="notifications-outline"
          label="Revisit reminders"
          detail="Offered after you save a card. Only when you ask, never at night."
          value={reminders}
          onChange={(on) => {
            setReminders(on);
            if (!on) {
              savedCards.cancelAllReminders();
            }
          }}
        />
      </Section>

      <Section title="YOUR STARTING POINT" order={5}>
        <ThemedText variant="caption" color="textMuted">
          These preferences guide how new Clarity Sessions begin. They won’t change conversations
          you’ve already started.
        </ThemedText>
        <Row
          testID="open-interests"
          icon="options-outline"
          label="What gets stuck in your head"
          detail={
            interests.length > 0
              ? interests.map((id) => INTERESTS[id].label).join(', ')
              : 'Nothing picked'
          }
          onPress={() => router.push('/personalize')}
        />
        <Row
          testID="open-support"
          icon="compass-outline"
          label="What helps most"
          detail={
            supportMode
              ? SUPPORT_OPTIONS[supportMode].label
              : `Nothing picked, so ${SUPPORT_OPTIONS[DEFAULT_SUPPORT_MODE].label.toLowerCase()}`
          }
          onPress={() => router.push('/personalize')}
        />
      </Section>

      <Section title="PLAN" order={6}>
        {ENABLE_PLUS_PURCHASES ? (
          <Row
            testID="open-plans"
            icon="sparkles-outline"
            label={plan === 'plus' ? 'Plus' : 'Free plan'}
            detail={
              plan === 'plus'
                ? 'Unlimited Clarity Sessions'
                : `${left} of ${FREE_TRIAL_SESSIONS} free sessions left`
            }
            onPress={() => router.push('/plans')}
          />
        ) : (
          // Only the count while Plus can't be bought: nothing to tap, nothing to buy.
          <View testID="plan-free-info" style={[styles.row, { backgroundColor: colors.surface }]}>
            <Icon name="sparkles-outline" size={20} color="primary" />
            <View style={styles.flex}>
              <ThemedText variant="label">Free</ThemedText>
              <ThemedText variant="caption" color="textMuted">
                {`${left} of ${FREE_TRIAL_SESSIONS} free Clarity Sessions left`}
              </ThemedText>
            </View>
          </View>
        )}
      </Section>

      <Section title="HELP" order={7}>
        <Row
          testID="open-help"
          icon="help-buoy-outline"
          label="Need help now?"
          detail="Free, confidential lines you can reach any time"
          onPress={() => router.push('/help')}
        />
      </Section>

      <Section title="YOUR DATA" order={8}>
        <ThemedText variant="caption" color="textMuted">
          {cleared
            ? 'All saved chats deleted.'
            : `${reflections.length} saved ${reflections.length === 1 ? 'chat' : 'chats'} and ${callCount} ${callCount === 1 ? 'call' : 'calls'}, encrypted${historyOn ? ' so only you can read them, on every device' : ' on this phone'}.`}
        </ThemedText>
        <Row
          testID="open-your-data"
          icon="download-outline"
          label="Download my data"
          detail="Your chats, calls, account and settings, in one file"
          onPress={() => router.push('/your-data')}
        />
        <ConfirmButton
          testID="delete-all"
          label="Delete all saved chats"
          confirmLabel="Tap again to delete every saved chat"
          onConfirm={() => {
            savedCards.removeAll();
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
            setDataProblem(null);
            void deleteEverything().then((done) => setDataProblem(done ? null : DELETE_PROBLEM));
          }}
        />
        <ThemedText variant="caption" color="textMuted">
          Delete everything removes your saved chats, calls, feedback, app lock and settings from
          this phone, and your history, settings and setup from your account.
        </ThemedText>
        <ConfirmButton
          testID="withdraw-consent"
          label="Withdraw consent"
          confirmLabel="Tap again to withdraw"
          onConfirm={() => {
            setDataProblem(null);
            void onboarding
              .withdraw()
              .then((done) =>
                setDataProblem(done ? null : 'Couldn’t save your changes. Please try again.'),
              );
          }}
        />
        {dataProblem ? <AuthNote text={dataProblem} /> : null}
      </Section>

      {__DEV__ ? (
        <Section title="DEVELOPER" order={9}>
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
        {auth.kind === 'demo' ? ' · demo sign-in' : ''}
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
