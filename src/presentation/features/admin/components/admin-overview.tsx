import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  ACTIVE_DAYS,
  accountsFor,
  type AdminAccount,
  type AdminFilter,
  type AdminOverview as Overview,
  ago,
  dayOf,
  signInLabel,
} from '@/domain/admin/overview';
import { Chip } from '@/presentation/components/chip';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const FILTERS: { id: AdminFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'plus-requests', label: 'Asked for Plus' },
  { id: 'subscribers', label: 'Subscribers' },
];

const EMPTY: Record<AdminFilter, string> = {
  all: 'No accounts yet.',
  active: `Nobody has been signed in within the last ${ACTIVE_DAYS} days.`,
  'plus-requests': 'Nobody has asked for Plus yet.',
  subscribers: 'No subscribers yet. Plus can’t be bought until purchases are turned on.',
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Total({ value, label, testID }: { value: number; label: string; testID: string }) {
  const { colors } = useTheme();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.total, { backgroundColor: colors.surface }]}>
      <ThemedText variant="heading">{value}</ThemedText>
      <ThemedText variant="caption" color="textMuted">
        {label}
      </ThemedText>
    </View>
  );
}

/** What's worth knowing about an account beyond its dates, in a few words each. */
function notesFor(account: AdminAccount): string[] {
  return [
    ...(account.plan === 'plus' ? ['On Plus'] : []),
    ...(account.plusRequestedAt ? [`Asked for Plus ${dayOf(account.plusRequestedAt)}`] : []),
    count(account.sessionsUsed, 'session used', 'sessions used'),
    ...(account.emailConfirmed ? [] : ['Email not confirmed']),
    ...(account.age === 'under-18' ? ['Said under 18'] : []),
    ...(account.age === 'not-answered' ? ['Age not answered'] : []),
    ...(account.age === 'adult' && !account.onboarded ? ['Onboarding not finished'] : []),
    ...(account.disabled ? ['Disabled'] : []),
  ];
}

function AccountRow({ account, now }: { account: AdminAccount; now: number }) {
  const { colors } = useTheme();
  return (
    <View testID="admin-account" style={[styles.row, { backgroundColor: colors.surface }]}>
      <ThemedText variant="label" selectable>
        {account.email ?? 'No email'}
      </ThemedText>
      <ThemedText variant="caption" color="textMuted">
        {`Active ${ago(account.lastActiveAt, now)} · Joined ${dayOf(account.createdAt)} · ${signInLabel(account)}`}
      </ThemedText>
      <ThemedText variant="caption" color="textMuted">
        {notesFor(account).join(' · ')}
      </ThemedText>
    </View>
  );
}

/** The totals, then the accounts, narrowed by one of four views. */
export function AdminOverview({ overview, now }: { overview: Overview; now: number }) {
  const [filter, setFilter] = useState<AdminFilter>('all');
  const { totals } = overview;
  const shown = accountsFor(overview, filter, now);

  return (
    <>
      <FadeIn order={1} style={styles.totals}>
        <Total testID="admin-total-accounts" value={totals.accounts} label="Accounts" />
        <Total testID="admin-total-day" value={totals.active.day} label="Active today" />
        <Total testID="admin-total-week" value={totals.active.week} label="Active this week" />
        <Total testID="admin-total-month" value={totals.active.month} label="Active this month" />
        <Total testID="admin-total-requests" value={totals.plusRequests} label="Asked for Plus" />
        <Total testID="admin-total-subscribers" value={totals.subscribers} label="Subscribers" />
      </FadeIn>
      <FadeIn order={2}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Which accounts"
          style={styles.filters}>
          {FILTERS.map((item) => (
            <Chip
              key={item.id}
              testID={`admin-filter-${item.id}`}
              label={item.label}
              selected={filter === item.id}
              onSelect={() => setFilter(item.id)}
            />
          ))}
        </View>
      </FadeIn>
      <FadeIn order={3} style={styles.rows}>
        {overview.complete ? null : (
          <ThemedText variant="caption" color="textMuted">
            {`Only the first ${overview.accounts.length} accounts are listed.`}
          </ThemedText>
        )}
        {shown.length === 0 ? (
          <ThemedText testID="admin-empty" color="textMuted">
            {EMPTY[filter]}
          </ThemedText>
        ) : (
          shown.map((account, index) => (
            <AccountRow key={`${account.email ?? ''}-${index}`} account={account} now={now} />
          ))
        )}
      </FadeIn>
    </>
  );
}

const styles = StyleSheet.create({
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  total: {
    borderRadius: radius.lg,
    flexBasis: '30%',
    flexGrow: 1,
    gap: spacing.xs,
    minWidth: 96,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  rows: {
    gap: spacing.sm,
  },
  row: {
    borderRadius: radius.lg,
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
});
