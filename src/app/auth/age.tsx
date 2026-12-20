import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { isAdult, isPlausibleBirthYear } from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { Chip } from '@/presentation/components/chip';
import { ThemedText } from '@/presentation/components/themed-text';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';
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
 * Before any account: a birth month and year. The question doesn't hint at an answer, the date
 * is never kept, and someone under 18 is kindly turned away before they give an email.
 */
export default function AgeScreen() {
  const router = useRouter();
  const confirmAdult = useOnboardingStore((state) => state.confirmAdult);
  const resetOnboarding = useOnboardingStore((state) => state.reset);
  const blockAsUnderage = useOnboardingStore((state) => state.blockAsUnderage);
  const [month, setMonth] = useState<number | null>(null);
  const [year, setYear] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const go = () => {
    const born = Number(year);
    if (month === null || !isPlausibleBirthYear(born)) {
      setProblem('Pick the month, and type the year as four digits, like 2001.');
      return;
    }
    if (isAdult(born, month)) {
      // A new account starts onboarding from the beginning, even on a phone that finished it
      // before.
      resetOnboarding();
      confirmAdult();
      router.push('/auth/sign-up');
    } else {
      // The guards then show the under-18 screen, with help lines.
      blockAsUnderage();
    }
  };

  return (
    <AuthScreen
      title="When were you born?"
      line="We don’t keep your birthday, only whether the app fits your age."
      footer={
        <Button
          testID="age-continue"
          label="Continue"
          disabled={month === null || year.length !== 4}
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
      {problem ? <AuthNote text={problem} /> : null}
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
