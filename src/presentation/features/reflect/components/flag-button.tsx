import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { FeedbackPlace } from '@/domain/feedback/types';
import { Button } from '@/presentation/components/button';
import { spacing } from '@/presentation/theme/tokens';

/** A quiet way to say a response was unhelpful, wrong, judgmental or unsafe. */
export function FlagButton({ place }: { place: FeedbackPlace }) {
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      <Button
        testID="flag-response"
        variant="quiet"
        icon="flag-outline"
        label="Something not right?"
        accessibilityHint="Tell us what wasn’t helpful or felt wrong"
        onPress={() => router.push({ pathname: '/feedback', params: { place } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    marginTop: -spacing.xs,
  },
});
