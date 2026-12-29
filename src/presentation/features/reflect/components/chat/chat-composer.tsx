import {
  type ComponentRef,
  type ReactNode,
  type Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextStyle,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { photoReader } from '@/composition/device';
import { addScreenshotWords } from '@/domain/photos/screenshot-text';
import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useDictation } from '@/presentation/features/reflect/use-dictation';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { minTouchTarget, radius, spacing, typography } from '@/presentation/theme/tokens';

const MAX_LENGTH = 2000;
const INPUT_PADDING = spacing.sm;
// Up to seven lines show before the box scrolls, so a longer message can be read back and changed.
const VISIBLE_LINES = 7;
const MAX_INPUT_HEIGHT = typography.callout.lineHeight * VISIBLE_LINES + INPUT_PADDING * 2;
const TOOL_SIZE = 34;
// The photo and mic buttons look small, but a finger gets the full minimum touch target.
const TOOL_HIT_SLOP = (minTouchTarget - TOOL_SIZE) / 2;
const SEND_SIZE = 40;
const BAR_PADDING = spacing.xs + 2;
const BAR_BORDER = 1.5;
// The photo and mic sit beside the box, level with its first line as it grows.
const TOOL_OFFSET = (SEND_SIZE + BAR_PADDING * 2 + BAR_BORDER * 2 - TOOL_SIZE) / 2;

const PHOTO_NOTES = {
  unavailable:
    'Reading photos isn’t available in this version of the app. For now, type what it says.',
  'no-words':
    'I couldn’t find any words in that photo. Try a screenshot of the messages, or type what happened.',
  failed: 'I couldn’t read that photo just now. Try again in a minute, or type what it says.',
  added: 'The words from your photo are in the box. Check them, and add anything, before you send.',
  trimmed:
    'The words from your photo are in the box, but only the first part fit. Check them before you send.',
};

/** A soft ring that breathes out from the mic while it listens. Still, with reduced motion. */
function ListeningPulse() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    progress.set(
      withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false),
    );
    return () => cancelAnimation(progress);
  }, [progress, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.3 * (1 - progress.get()),
    transform: [{ scale: 1 + progress.get() * 0.45 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.round, { backgroundColor: colors.primary }, style]}
    />
  );
}

function ToolButton({
  testID,
  icon,
  label,
  hint,
  active = false,
  disabled,
  onPress,
}: {
  testID: string;
  icon: IconName;
  label: string;
  hint?: string;
  active?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      pressedScale={0.9}
      hitSlop={TOOL_HIT_SLOP}
      onPress={onPress}
      style={[
        styles.round,
        styles.tool,
        { backgroundColor: active ? colors.primary : colors.primarySoft },
        disabled && styles.dimmed,
      ]}>
      {active ? <ListeningPulse /> : null}
      <Icon name={icon} size={18} color={active ? 'onPrimary' : 'primary'} />
    </PressableScale>
  );
}

/**
 * Where the person types, or talks, or adds the words from a screenshot. A photo is read on the
 * phone and the mic turns speech into text; either way the words land in the box, for the
 * person to check before sending. Anything above it, such as a Skip chip, sits in `extra`.
 */
export function ChatComposer({
  value,
  onChange,
  onSend,
  placeholder,
  disabled = false,
  extra,
  inputRef,
  selection,
  onSelectionChange,
}: {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  placeholder: string;
  disabled?: boolean;
  extra?: ReactNode;
  /** The box itself, so a starter prompt can put the cursor in it. */
  inputRef?: Ref<TextInputInstance>;
  /** Where the cursor goes, once, such as at the end of a starter prompt. */
  selection?: { start: number; end: number };
  onSelectionChange?: () => void;
}) {
  const { colors } = useTheme();
  const [note, setNote] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const dictation = useDictation({ value, onChange, onNote: setNote });

  // What holds the box, so the web can size the box inside it.
  const bar = useRef<ComponentRef<typeof View> | null>(null);

  // Phones grow a multiline box as it fills; a browser's doesn't, so it's sized to its words here,
  // up to seven lines, and scrolls after that.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }
    const holder = bar.current as unknown as HTMLElement | null;
    const element = holder?.querySelector?.('textarea');
    if (!element) {
      return;
    }
    element.style.height = 'auto';
    const height = Math.min(element.scrollHeight, MAX_INPUT_HEIGHT);
    element.style.height = `${height}px`;
    element.style.overflowY = element.scrollHeight > MAX_INPUT_HEIGHT ? 'auto' : 'hidden';
  }, [value]);
  const busy = disabled || reading;
  const canSend = !busy && value.trim().length > 0;

  const addPhoto = async () => {
    setNote(null);
    dictation.cancel();
    if (!photoReader.canReadPhotos()) {
      setNote(PHOTO_NOTES.unavailable);
      return;
    }
    try {
      const uri = await photoReader.choosePhoto();
      if (!uri) {
        return;
      }
      setReading(true);
      const result = await photoReader.readPhotoWords(uri);
      if (result.kind !== 'words') {
        setNote(PHOTO_NOTES[result.kind]);
        return;
      }
      const { text, trimmed } = addScreenshotWords(value, result.text, MAX_LENGTH);
      onChange(text);
      setNote(trimmed ? PHOTO_NOTES.trimmed : PHOTO_NOTES.added);
      haptic('selection');
    } catch {
      setNote(PHOTO_NOTES.failed);
    } finally {
      setReading(false);
    }
  };

  const type = (text: string) => {
    // Typing takes over from the mic.
    if (dictation.listening) {
      dictation.cancel();
    }
    setNote(null);
    onChange(text);
  };

  const send = () => {
    dictation.cancel();
    setNote(null);
    onSend();
  };

  const status = dictation.listening
    ? 'Listening… tap the mic to stop. Nothing is recorded.'
    : reading
      ? 'Reading the words in your photo, on your phone…'
      : note;

  return (
    <View style={styles.wrap}>
      {extra}
      {status ? (
        <View testID="chat-note" accessibilityLiveRegion="polite" style={styles.status}>
          {dictation.listening ? (
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          ) : (
            <Icon
              name={reading ? 'scan-outline' : 'information-circle-outline'}
              size={16}
              color="textMuted"
            />
          )}
          <ThemedText variant="caption" color="textMuted" style={styles.statusText}>
            {status}
          </ThemedText>
        </View>
      ) : null}
      <View style={styles.row}>
        <ToolButton
          testID="chat-photo"
          icon="image-outline"
          label="Add words from a photo"
          hint="Pick a screenshot. Your phone reads its words, and the photo isn’t kept."
          disabled={busy}
          onPress={() => void addPhoto()}
        />
        <View
          ref={bar}
          style={[
            styles.bar,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: dictation.listening ? colors.primary : colors.surfaceMuted,
            },
          ]}>
          <TextInput
            ref={inputRef}
            testID="chat-input"
            selection={selection}
            onSelectionChange={onSelectionChange}
            accessibilityLabel={placeholder}
            value={value}
            onChangeText={type}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            multiline
            // One line to start; it grows with what's written (see above for the web).
            rows={Platform.OS === 'web' ? 1 : undefined}
            maxLength={MAX_LENGTH}
            editable={!busy}
            style={[
              styles.input,
              typography.callout,
              { color: colors.text },
              Platform.OS === 'web' && styles.noOutline,
            ]}
          />
          <PressableScale
            testID="chat-send"
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !canSend }}
            disabled={!canSend}
            pressedScale={0.9}
            onPress={send}
            style={[
              styles.round,
              styles.send,
              { backgroundColor: canSend ? colors.primary : colors.border },
            ]}>
            <Icon name="arrow-up" size={20} color={canSend ? 'onPrimary' : 'textMuted'} />
          </PressableScale>
        </View>
        <ToolButton
          testID="chat-mic"
          icon={dictation.listening ? 'stop' : 'mic-outline'}
          label={dictation.listening ? 'Stop voice typing' : 'Talk instead of typing'}
          hint={dictation.listening ? undefined : 'Your phone turns what you say into text.'}
          active={dictation.listening}
          disabled={busy}
          onPress={dictation.toggle}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  status: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  statusText: {
    flex: 1,
  },
  dot: {
    borderRadius: radius.pill,
    height: 8,
    marginHorizontal: 4,
    width: 8,
  },
  row: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bar: {
    alignItems: 'flex-end',
    // Fully round while it's one line, like a message box on any phone.
    borderRadius: radius.xl,
    borderWidth: BAR_BORDER,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingLeft: BAR_PADDING + spacing.xs,
    paddingRight: BAR_PADDING,
    paddingVertical: BAR_PADDING,
  },
  input: {
    flex: 1,
    maxHeight: MAX_INPUT_HEIGHT,
    minHeight: 40,
    paddingBottom: INPUT_PADDING,
    paddingHorizontal: spacing.xs,
    paddingTop: INPUT_PADDING,
  },
  // React Native's types don't model 'none'; this style only ever applies on web.
  noOutline: { outlineStyle: 'none' } as unknown as TextStyle,
  round: {
    borderRadius: radius.pill,
  },
  tool: {
    alignItems: 'center',
    height: TOOL_SIZE,
    justifyContent: 'center',
    marginBottom: TOOL_OFFSET,
    width: TOOL_SIZE,
  },
  dimmed: {
    opacity: 0.5,
  },
  send: {
    alignItems: 'center',
    height: SEND_SIZE,
    justifyContent: 'center',
    width: SEND_SIZE,
  },
});
