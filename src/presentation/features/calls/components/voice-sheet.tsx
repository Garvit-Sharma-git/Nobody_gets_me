import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { speechListener, speechVoice } from '@/composition/device';
import { usePreferencesStore } from '@/composition/stores';
import type { CallVoice, VoiceGender } from '@/domain/calls/types';
import {
  DEFAULT_VOICE,
  GENDER_ORDER,
  VOICE_GENDERS,
  VOICE_ORDER,
  VOICE_SAMPLE,
  VOICE_STYLES,
} from '@/domain/calls/voices';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon, type IconName } from '@/presentation/components/icon';
import { IconButton } from '@/presentation/components/icon-button';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { SegmentedTabs } from '@/presentation/components/segmented-tabs';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { maxContentWidth, radius, spacing } from '@/presentation/theme/tokens';

/**
 * Stack options for a voice sheet: a native sheet from the bottom on phones. Browsers have no
 * native sheet, so there the screen is see-through and the sheet draws its own.
 */
export const VOICE_SHEET_OPTIONS =
  Platform.OS === 'web'
    ? ({
        presentation: 'transparentModal',
        animation: 'none',
        contentStyle: { backgroundColor: 'transparent' },
      } as const)
    : ({
        presentation: 'formSheet',
        sheetAllowedDetents: 'fitToContents',
        sheetGrabberVisible: true,
        sheetCornerRadius: radius.xl,
      } as const);

/**
 * Which voice should calls be spoken in? Female and male voices sit on two tabs, each in three
 * styles that can be heard first. Opens before the first call, and from Settings.
 */
export function VoiceSheet({
  actionLabel,
  actionIcon,
  actionTestID,
  beforeCall = false,
  onChoose,
}: {
  actionLabel: string;
  actionIcon?: IconName;
  actionTestID: string;
  /** Before a call: that Settings can change it, where calls are saved, and a note when this
   * phone can't listen. */
  beforeCall?: boolean;
  /** Runs after the voice is saved. */
  onChoose: (voice: CallVoice) => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const saved = usePreferencesStore((state) => state.callVoice);
  const setCallVoice = usePreferencesStore((state) => state.setCallVoice);
  const [voice, setVoice] = useState<CallVoice>(saved ?? DEFAULT_VOICE);
  const [listening, setListening] = useState<boolean | null>(null);
  const web = Platform.OS === 'web';

  useEffect(() => {
    if (beforeCall) {
      void speechListener.canListen().then(setListening);
    }
    // A sample stops when the sheet closes.
    return () => speechVoice.stopSpeaking();
  }, [beforeCall]);

  const hear = (next: CallVoice) => {
    setVoice(next);
    speechVoice.stopSpeaking();
    void speechVoice.speakAs(next, VOICE_SAMPLE);
  };

  const choose = () => {
    speechVoice.stopSpeaking();
    setCallVoice(voice);
    onChoose(voice);
  };

  const sheet = (
    <View
      style={[
        styles.sheet,
        { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.sm },
        web && [styles.webSheet, { backgroundColor: colors.background }],
      ]}>
      {Platform.OS !== 'ios' ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.grabber, { backgroundColor: colors.border }]}
        />
      ) : null}

      <View style={styles.header}>
        <IconButton icon="close" label="Close" onPress={() => router.back()} />
        <View style={styles.flex}>
          <ThemedText variant="heading" accessibilityRole="header">
            Choose a voice
          </ThemedText>
          {beforeCall ? (
            <ThemedText variant="caption" color="textMuted">
              You can change it any time in Settings.
            </ThemedText>
          ) : null}
        </View>
      </View>

      <SegmentedTabs<VoiceGender>
        label="Kind of voice"
        value={voice.gender}
        onChange={(gender) => setVoice({ gender, style: voice.style })}
        options={GENDER_ORDER.map((gender) => ({
          id: gender,
          label: VOICE_GENDERS[gender].label,
          testID: `voice-tab-${gender}`,
        }))}
      />

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={`${VOICE_GENDERS[voice.gender].label} voices`}
        style={styles.list}>
        {VOICE_ORDER.map((style) => {
          const option = VOICE_STYLES[style];
          const selected = voice.style === style;
          const kind = VOICE_GENDERS[voice.gender].label.toLowerCase();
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
                accessibilityLabel={`${option.label} ${kind} voice. ${option.line}`}
                accessibilityState={{ checked: selected }}
                pressedScale={0.98}
                onPress={() => {
                  if (!selected) {
                    haptic('selection');
                    setVoice({ gender: voice.gender, style });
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
                accessibilityLabel={`Hear the ${option.label.toLowerCase()} ${kind} voice`}
                hitSlop={8}
                pressedScale={0.9}
                onPress={() => hear({ gender: voice.gender, style })}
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

      {beforeCall ? (
        <View style={styles.notes}>
          <View style={styles.note}>
            <Icon name="lock-closed-outline" size={16} color="textMuted" />
            <ThemedText variant="caption" color="textMuted" style={styles.flex}>
              Each call is saved to History with a transcript, encrypted so only you can read it.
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
        </View>
      ) : null}

      <Button
        testID={actionTestID}
        label={actionLabel}
        icon={actionIcon}
        haptic="confirm"
        onPress={choose}
      />
    </View>
  );

  if (!web) {
    return sheet;
  }
  // The browser's own sheet: the page dims behind it, and a tap there closes it.
  return (
    <View style={styles.webFrame}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={() => router.back()}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
      />
      <FadeIn order={0} style={styles.webColumn}>
        {sheet}
      </FadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  grabber: {
    alignSelf: 'center',
    borderRadius: radius.pill,
    height: 5,
    marginBottom: -spacing.xs,
    width: 36,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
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
    minHeight: 60,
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
    gap: spacing.sm,
  },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  webFrame: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  webColumn: {
    alignSelf: 'center',
    maxWidth: maxContentWidth,
    width: '100%',
  },
  webSheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
});
