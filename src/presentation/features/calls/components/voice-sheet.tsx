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
  OFFERED_STYLE,
  offeredVoice,
  VOICE_GENDERS,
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
 * Which voice should calls be spoken in? A clear female or male voice, on two tabs, that can be
 * heard first. Opens before the first call, and from Settings.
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
  const [voice, setVoice] = useState<CallVoice>(saved ? offeredVoice(saved.gender) : DEFAULT_VOICE);
  const offered = VOICE_STYLES[OFFERED_STYLE];
  const kind = VOICE_GENDERS[voice.gender].label.toLowerCase();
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
        onChange={(gender) => {
          haptic('selection');
          setVoice(offeredVoice(gender));
        }}
        options={GENDER_ORDER.map((gender) => ({
          id: gender,
          label: VOICE_GENDERS[gender].label,
          testID: `voice-tab-${gender}`,
        }))}
      />

      <View
        style={[styles.option, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View testID={`voice-${OFFERED_STYLE}`} style={styles.choose}>
          <View style={styles.flex}>
            <ThemedText variant="label">{offered.label}</ThemedText>
            <ThemedText variant="caption" color="textMuted">
              {offered.line}
            </ThemedText>
          </View>
        </View>
        <PressableScale
          testID={`hear-${OFFERED_STYLE}`}
          accessibilityRole="button"
          accessibilityLabel={`Hear the ${offered.label.toLowerCase()} ${kind} voice`}
          hitSlop={8}
          pressedScale={0.9}
          onPress={() => hear(voice)}
          style={[styles.play, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="play" size={18} color="primary" />
        </PressableScale>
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
