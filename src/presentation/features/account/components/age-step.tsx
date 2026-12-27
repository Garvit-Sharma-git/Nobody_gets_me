import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { isAdult, isPlausibleBirthYear, isRealDay, needsBirthDay } from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { Chip } from '@/presentation/components/chip';
import { ThemedText } from '@/presentation/components/themed-text';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';
import { SAVE_PROBLEM } from '@/presentation/features/onboarding/components/save-problem';
import { spacing } from '@/presentation/theme/tokens';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * A birth month and year, asked the same way wherever it's needed: before signing up, and for
 * someone new who signed in with Google straight from the log-in screen. The question doesn't hint
 * at an answer, and the date itself is never kept or passed on: only whether it's 18 or older. The
 * day is asked only when the month and year can't settle it.
 */
export function AgeStep({
  onAdult,
  onUnder,
  saving = false,
  failed = false,
}: {
  onAdult: () => void;
  onUnder: () => void;
  /** The account is being told, after a signed-in person said 18 or older. */
  saving?: boolean;
  /** The account couldn't be told; Continue tries again with the same answer. */
  failed?: boolean;
}) {
  const [month, setMonth] = useState<number | null>(null);
  const [year, setYear] = useState('');
  const [day, setDay] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const asksDay = month !== null && year.length === 4 && needsBirthDay(Number(year), month);

  const go = () => {
    const born = Number(year);
    if (month === null || !isPlausibleBirthYear(born)) {
      setProblem('Pick the month, and type the year as four digits, like 2001.');
      return;
    }
    if (asksDay && !isRealDay(born, month, Number(day))) {
      setProblem('Type the day of the month as a number, like 14.');
      return;
    }
    if (isAdult(born, month, asksDay ? Number(day) : null)) {
      onAdult();
    } else {
      onUnder();
    }
  };

  return (
    <AuthScreen
      title="When were you born?"
      line="We don’t keep your birthday, only whether the app fits your age."
      footer={
        <Button
          testID="age-continue"
          label={saving ? 'Saving…' : failed ? 'Retry' : 'Continue'}
          disabled={month === null || year.length !== 4 || (asksDay && !day) || saving}
          onPress={go}
        />
      }>
      <View style={styles.group}>
        <ThemedText variant="label">Month</ThemedText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Birth month" style={styles.months}>
          {MONTHS.map((label, index) => (
            <View key={label} style={styles.month}>
              <Chip
                testID={`age-month-${index + 1}`}
                label={label}
                accessibilityLabel={MONTH_NAMES[index]}
                selected={month === index + 1}
                onSelect={() => {
                  setProblem(null);
                  setMonth(index + 1);
                }}
              />
            </View>
          ))}
        </View>
      </View>
      <AuthField
        testID="age-year"
        label="Year"
        placeholder="YYYY"
        keyboardType="number-pad"
        maxLength={4}
        autoComplete="birthdate-year"
        value={year}
        onChangeText={(text) => {
          setProblem(null);
          setYear(text.replace(/\D/g, ''));
        }}
        onSubmitEditing={go}
      />
      {asksDay ? (
        <AuthField
          testID="age-day"
          label="Day"
          placeholder="DD"
          keyboardType="number-pad"
          maxLength={2}
          autoComplete="birthdate-day"
          value={day}
          onChangeText={(text) => {
            setProblem(null);
            setDay(text.replace(/\D/g, ''));
          }}
          onSubmitEditing={go}
        />
      ) : null}
      {problem ? <AuthNote text={problem} /> : null}
      {failed && !problem ? <AuthNote text={SAVE_PROBLEM} /> : null}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.xs + 2,
  },
  months: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
    rowGap: spacing.sm,
  },
  // Three to a row, so a chosen month's check mark always fits.
  month: {
    paddingHorizontal: spacing.xs,
    width: '33.333%',
  },
});
