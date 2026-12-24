import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePreferencesStore } from '@/composition/stores';
import { voiceLabel } from '@/domain/calls/voices';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { VoiceOrb } from '@/presentation/features/calls/components/voice-orb';
import { useStartCall } from '@/presentation/features/calls/use-start-call';
import { spacing } from '@/presentation/theme/tokens';

/**
 * The evening call, ringing: opened from its notification. Answer starts a call that asks how
 * the day went; "Not tonight" closes it, with nothing more asked and nothing missed.
 */
export default function IncomingCallScreen() {
  const router = useRouter();
  const answer = useStartCall('evening');
  const voice = usePreferencesStore((state) => state.callVoice);

  return (
    <AppScreen
      footer={
        <>
          <Button
            testID="evening-answer"
            label="Answer"
            icon="call"
            haptic="confirm"
            onPress={answer}
          />
          <Button
            testID="evening-decline"
            variant="quiet"
            label="Not tonight"
            onPress={() => router.dismissTo('/')}
          />
        </>
      }>
      <View style={styles.stage}>
        <VoiceOrb mode="speaking" />
        <FadeIn style={styles.copy}>
          <ThemedText variant="overline" color="primary" style={styles.centered}>
            EVENING CALL
          </ThemedText>
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            How did today go?
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            {voice ? voiceLabel(voice.style, voice.gender) : 'Answer if you’d like to talk.'}
          </ThemedText>
        </FadeIn>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingTop: spacing.xl,
  },
  copy: {
    gap: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
});
