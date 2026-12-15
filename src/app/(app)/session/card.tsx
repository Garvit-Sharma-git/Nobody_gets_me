import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { PopIn } from '@/components/pop-in';
import { cardFromSession } from '@/features/reflect/card';
import { ClarityCardView } from '@/features/reflect/components/clarity-card-view';
import { DemoBadge } from '@/features/reflect/components/demo-badge';
import { FlagButton } from '@/features/reflect/components/flag-button';
import { SessionFrame, SessionGone, StepHeader } from '@/features/reflect/components/session-frame';
import { useSessionStore } from '@/features/reflect/session-store';
import { buildReflection } from '@/features/reflections/build';
import { useReflectionsStore } from '@/features/reflections/store';
import { spacing } from '@/theme/tokens';

/** The Clarity Card: everything from the session on one card, to save, tweak, or let go of. */
export default function CardScreen() {
  const router = useRouter();
  const session = useSessionStore();
  const card = cardFromSession(session);

  if (!card) {
    return <SessionGone />;
  }

  const save = () => {
    const state = useSessionStore.getState();
    if (!state.savedId) {
      const reflection = buildReflection(state);
      if (!reflection) {
        return;
      }
      useReflectionsStore.getState().add(reflection);
      state.markSaved(reflection.id);
    }
    router.push('/session/close');
  };

  return (
    <SessionFrame
      step="card"
      footer={
        session.savedId ? (
          <Button
            testID="card-continue"
            label="Continue"
            onPress={() => router.push('/session/close')}
          />
        ) : (
          <>
            <Button
              testID="save-card"
              label="Save card"
              icon="bookmark-outline"
              haptic="success"
              onPress={save}
            />
            <Button
              testID="finish-without-saving"
              variant="quiet"
              label="Finish without saving"
              onPress={() => router.push('/session/close')}
            />
          </>
        )
      }>
      <FadeIn order={0}>
        <StepHeader title="Your Clarity Card" line="Everything from this session, in one place." />
      </FadeIn>
      <DemoBadge />
      <PopIn delay={120}>
        <ClarityCardView card={card} />
      </PopIn>
      <View style={styles.actions}>
        {session.savedId ? null : (
          <Button
            testID="edit-card"
            variant="quiet"
            icon="create-outline"
            label="Make a small edit"
            onPress={() => router.push('/session/edit-card')}
          />
        )}
        <FlagButton place="card" />
      </View>
    </SessionFrame>
  );
}

const styles = StyleSheet.create({
  actions: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: -spacing.sm,
  },
});
