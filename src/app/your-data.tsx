import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCallsStore, useReflectionsStore } from '@/composition/stores';
import { exportData } from '@/composition/use-cases';
import type { ExportFormat } from '@/domain/privacy/export';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon, type IconName } from '@/presentation/components/icon';
import { IconButton } from '@/presentation/components/icon-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { useAuthUser } from '@/presentation/hooks/use-auth';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const PROBLEM = {
  unreadable:
    'Some of what’s saved couldn’t be read just now, so no file was made. Close the app, open it and try again.',
  'not-offered': 'Couldn’t make the file. Please try again.',
};

/**
 * A copy of everything kept about the person, made on this phone. Open from Settings, and from the
 * screens that stand in the way of Settings: agreeing to a changed notice, and being under 18.
 */
export default function YourDataScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const user = useAuthUser();
  const chats = useReflectionsStore((state) => state.reflections.length);
  const calls = useCallsStore((state) => state.calls.length);
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState<{ kind: 'problem' | 'done'; text: string } | null>(null);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const make = async (format: ExportFormat) => {
    setWorking(true);
    setNote(null);
    const result = await exportData(format);
    setWorking(false);
    if (!result.ok) {
      setNote({ kind: 'problem', text: PROBLEM[result.reason] });
    } else if (result.countsMissing) {
      setNote({
        kind: 'problem',
        text: 'Your file is ready, but our server couldn’t be reached, so your session counts aren’t in it. Try again later for those.',
      });
    } else {
      setNote({ kind: 'done', text: 'Your file is ready.' });
    }
  };

  const holds: { icon: IconName; text: string }[] = [
    {
      icon: 'chatbubbles-outline',
      text: `${count(chats, 'saved chat', 'saved chats')}, with ${chats === 1 ? 'its card' : 'their cards'}`,
    },
    { icon: 'call-outline', text: `${count(calls, 'call', 'calls')}, as written transcripts` },
    { icon: 'person-circle-outline', text: 'Your account, settings and session counts' },
  ];

  return (
    <AppScreen
      ambient={false}
      left={<IconButton icon="close" label="Close" onPress={close} />}
      footer={
        <>
          {note ? <AuthNote kind={note.kind} text={note.text} /> : null}
          <Button
            testID="export-to-read"
            label={working ? 'Making your file…' : 'Download to read'}
            disabled={working || !user}
            onPress={() => void make('to-read')}
          />
          <Button
            testID="export-data"
            variant="quiet"
            label="Download for another service (JSON)"
            disabled={working || !user}
            onPress={() => void make('data')}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          Download your data
        </ThemedText>
        <ThemedText color="textMuted">
          {user
            ? 'One file with everything kept about you.'
            : 'Log in first to download your data.'}
        </ThemedText>
      </FadeIn>
      <FadeIn order={1} style={styles.rows}>
        {holds.map((item) => (
          <View key={item.icon} style={[styles.row, { backgroundColor: colors.surface }]}>
            <Icon name={item.icon} size={20} color="primary" />
            <ThemedText variant="label" style={styles.flex}>
              {item.text}
            </ThemedText>
          </View>
        ))}
      </FadeIn>
      <FadeIn order={2}>
        <ThemedText variant="caption" color="textMuted">
          The file isn’t encrypted. Keep it somewhere only you can open.
        </ThemedText>
      </FadeIn>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  rows: {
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
});
