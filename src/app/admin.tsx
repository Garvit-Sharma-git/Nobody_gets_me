import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { adminAccounts } from '@/composition/admin';
import { ago } from '@/domain/admin/overview';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { AdminOverview } from '@/presentation/features/admin/components/admin-overview';
import { useAuthUser } from '@/presentation/hooks/use-auth';
import { spacing } from '@/presentation/theme/tokens';

const PROBLEM = {
  'not-set-up': 'The server has no key to read the accounts with yet.',
  unavailable: 'Couldn’t read the accounts right now.',
};

/**
 * The owner's list of accounts. Nothing in the app links here: it's opened by its address. The AI
 * Worker decides who may see it, and anyone else, signed in or not, sees a page that isn't there.
 */
export default function AdminScreen() {
  const router = useRouter();
  const user = useAuthUser();
  // Asked again whenever who's signed in changes, and never kept once the page is left, so one
  // person's list never shows for another.
  const { data, isFetching, refetch } = useQuery({
    queryKey: ['admin-accounts', user?.id ?? null],
    queryFn: async () => ({ answer: await adminAccounts.load(), at: Date.now() }),
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const answer = isFetching ? null : (data?.answer ?? null);
  const now = data?.at ?? 0;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const overview = answer?.kind === 'ok' ? answer.overview : null;
  const problem =
    answer?.kind === 'not-set-up' || answer?.kind === 'unavailable' ? PROBLEM[answer.kind] : null;

  return (
    <AppScreen
      ambient={false}
      left={<IconButton icon="close" label="Close" onPress={close} />}
      footer={
        answer === null ? null : answer.kind === 'not-admin' ? (
          <Button testID="admin-home" label="Return to Home" onPress={() => router.replace('/')} />
        ) : (
          <Button
            testID="admin-refresh"
            variant={overview ? 'quiet' : 'primary'}
            label={overview ? 'Refresh' : 'Try again'}
            onPress={() => void refetch()}
          />
        )
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          {answer?.kind === 'not-admin' ? 'Nothing here' : 'Accounts'}
        </ThemedText>
        <ThemedText testID="admin-status" color="textMuted" accessibilityLiveRegion="polite">
          {answer === null
            ? 'Loading…'
            : answer.kind === 'not-admin'
              ? 'This page doesn’t exist.'
              : (problem ?? `Updated ${ago(overview?.asOf ?? null, now)}.`)}
        </ThemedText>
      </FadeIn>
      {overview ? <AdminOverview overview={overview} now={now} /> : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
});
