import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSessionStore } from '@/composition/stores';
import { chatGuide } from '@/composition/use-cases';
import type { LineSide } from '@/domain/clarity/types';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { IconButton } from '@/presentation/components/icon-button';
import { TextArea } from '@/presentation/components/text-area';
import { ThemedText } from '@/presentation/components/themed-text';
import { spacing } from '@/presentation/theme/tokens';

const TITLES: Record<LineSide, string> = {
  known: 'Something you know',
  assumed: 'Something you might be assuming',
};

/** Reword one line, move it to the other list, or remove it. Or add a new one. */
export default function EditLineScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; side?: string }>();
  const line = useSessionStore((state) => state.lines.find((item) => item.id === params.id));
  const addLine = useSessionStore((state) => state.addLine);
  const updateLine = useSessionStore((state) => state.updateLine);
  const removeLine = useSessionStore((state) => state.removeLine);
  const side: LineSide = line?.side ?? (params.side === 'assumed' ? 'assumed' : 'known');
  const [text, setText] = useState(line?.text ?? '');
  const close = <IconButton icon="close" label="Close" onPress={() => router.back()} />;

  if (params.id && !line) {
    return (
      <AppScreen left={close} centered>
        <ThemedText variant="title">This line is gone</ThemedText>
      </AppScreen>
    );
  }

  const words = text.trim();
  const other: LineSide = side === 'known' ? 'assumed' : 'known';

  return (
    <AppScreen
      keyboard
      ambient={false}
      left={close}
      footer={
        <Button
          testID="edit-line-done"
          label={line ? 'Done' : 'Add'}
          disabled={words.length === 0}
          onPress={() => {
            if (line) {
              updateLine(line.id, { text: words });
            } else {
              addLine(side, words);
            }
            chatGuide.noticed(words);
            router.back();
          }}
        />
      }>
      <ThemedText variant="title" accessibilityRole="header">
        {TITLES[side]}
      </ThemedText>
      <TextArea
        testID="edit-line-text"
        accessibilityLabel="This line"
        value={text}
        onChangeText={setText}
        placeholder={
          side === 'known' ? 'Something you saw or heard' : 'A guess, a reading or a worry'
        }
        maxLength={200}
        minHeight={96}
      />
      {line ? (
        <View style={styles.actions}>
          <Button
            testID="edit-line-move"
            variant="secondary"
            label={side === 'known' ? 'Actually, it’s an assumption' : 'I actually know this'}
            accessibilityHint={`Moves it to ${TITLES[other].toLowerCase()}`}
            onPress={() => {
              updateLine(line.id, { text: words || line.text, side: other });
              chatGuide.noticed(words);
              router.back();
            }}
          />
          <Button
            testID="edit-line-remove"
            variant="quiet"
            label="Remove this line"
            onPress={() => {
              removeLine(line.id);
              router.back();
            }}
          />
        </View>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.xs,
  },
});
