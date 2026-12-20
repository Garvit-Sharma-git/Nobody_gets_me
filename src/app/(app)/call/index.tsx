import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { speechListener, speechVoice } from '@/composition/device';
import { usePreferencesStore } from '@/composition/stores';
import type { VoiceStyle } from '@/domain/calls/types';
import { VOICE_ORDER, VOICE_SAMPLE, VOICE_STYLES } from '@/domain/calls/voices';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { IconButton } from '@/presentation/components/icon-button';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * Before every call: which voice would you like to hear? Each can be heard first. The last one
 * picked is ready, so starting again is one tap.
 */
export default function ChooseVoiceScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const lastVoice = usePreferencesStore((state) => state.callVoice);
  const setCallVoice = usePreferencesStore((state) => state.setCallVoice);
  const [voice, setVoice] = useState<VoiceStyle>(lastVoice);
  const [listening, setListening] = useState<boolean | null>(null);

  useEffect(() => {
    void speechListener.canListen().then(setListening);
    // A sample stops when the person leaves.
    return () => speechVoice.stopSpeaking();
  }, []);

  const hear = (style: VoiceStyle) => {
    setVoice(style);
    speechVoice.stopSpeaking();
    void speechVoice.speakAs(style, VOICE_SAMPLE);
  };

  return (
    <AppScreen
      left={<IconButton icon="close" label="Close" onPress={() => router.back()} />}
      footer={
        <Button
          testID="call-start"
          label="Start call"
          icon="call"
          haptic="confirm"
          onPress={() => {
            speechVoice.stopSpeaking();
            setCallVoice(voice);
            router.replace({ pathname: '/call/live', params: { voice } });
          }}
        />
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          Choose a voice
        </ThemedText>
        <ThemedText color="textMuted">
          Pick the voice you’d like to hear. You can change it before any call.
        </ThemedText>
      </FadeIn>

      <FadeIn order={1}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Voice" style={styles.list}>
          {VOICE_ORDER.map((style) => {
            const option = VOICE_STYLES[style];
            const selected = voice === style;
            return (
              <View
                key={style}
                style={[
                  styles.option,
                  {
                    backgroundColor: selected ? colors.primarySoft : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}>
                <PressableScale
                  testID={`voice-${style}`}
                  accessibilityRole="radio"
                  accessibilityLabel={`${option.label}. ${option.line}`}
                  accessibilityState={{ checked: selected }}
                  pressedScale={0.98}
                  onPress={() => {
                    if (!selected) {
                      haptic('selection');
                      setVoice(style);
                    }
                  }}
                  style={styles.choose}>
                  <View
                    style={[
                      styles.radio,
                      { borderColor: selected ? colors.primary : colors.border },
                      selected && { backgroundColor: colors.primary },
                    ]}>
                    {selected ? <Icon name="checkmark" size={14} color="onPrimary" /> : null}
                  </View>
                  <View style={styles.flex}>
                    <ThemedText variant="label" color={selected ? 'primary' : 'text'}>
                      {option.label}
                    </ThemedText>
                    <ThemedText variant="caption" color="textMuted">
                      {option.line}
                    </ThemedText>
                  </View>
                </PressableScale>
                <PressableScale
                  testID={`hear-${style}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Hear the ${option.label.toLowerCase()} voice`}
                  hitSlop={8}
                  pressedScale={0.9}
                  onPress={() => hear(style)}
                  style={[
                    styles.play,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Icon name="play" size={18} color="primary" />
                </PressableScale>
              </View>
            );
          })}
        </View>
      </FadeIn>

      <FadeIn order={2} style={[styles.notes, { backgroundColor: colors.surfaceMuted }]}>
        <View style={styles.note}>
          <Icon name="lock-closed-outline" size={16} color="textMuted" />
          <ThemedText variant="caption" color="textMuted" style={styles.flex}>
            Each call is saved to History with a transcript, encrypted on this phone. You can delete
            it any time.
          </ThemedText>
        </View>
        {listening === false ? (
          <View testID="typed-note" style={styles.note}>
            <Icon name="keypad-outline" size={16} color="textMuted" />
            <ThemedText variant="caption" color="textMuted" style={styles.flex}>
              This version can’t listen yet, so you’ll type your replies. The guide still speaks.
              {Platform.OS === 'ios' ? ' If you can’t hear it, turn off silent mode.' : ''}
            </ThemedText>
          </View>
        ) : null}
      </FadeIn>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  list: {
    gap: spacing.sm,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.sm + spacing.xs,
  },
  choose: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    minHeight: 64,
    paddingLeft: spacing.md,
    paddingVertical: spacing.sm,
  },
  radio: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  play: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  notes: {
    borderRadius: radius.lg,
    gap: spacing.sm,
    padding: spacing.md,
  },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
