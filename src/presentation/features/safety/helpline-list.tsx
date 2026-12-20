import { StyleSheet, View } from 'react-native';

import { contactHelpline } from '@/composition/device';
import { type Helpline, helplineLabel } from '@/domain/safety/helplines';
import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { minTouchTarget, radius, spacing } from '@/presentation/theme/tokens';

export const VIA_ICON: Record<Helpline['via'], IconName> = {
  call: 'call-outline',
  text: 'chatbubble-outline',
  web: 'open-outline',
};

/** Helplines as large, unmistakable buttons. Free to use, never behind a paywall. */
export function HelplineList({ helplines }: { helplines: Helpline[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      {helplines.map((helpline) => (
        <PressableScale
          key={helpline.id}
          accessibilityRole={helpline.via === 'web' ? 'link' : 'button'}
          accessibilityLabel={helplineLabel(helpline)}
          accessibilityHint={helpline.description}
          onPress={() => contactHelpline(helpline)}
          style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.text}>
            <ThemedText variant="bodyStrong">
              {helpline.via === 'call' ? `${helpline.name} · ${helpline.number}` : helpline.name}
            </ThemedText>
            <ThemedText variant="caption" color="textMuted">
              {helpline.description}
            </ThemedText>
          </View>
          <View style={[styles.action, { backgroundColor: colors.primary }]}>
            <Icon name={VIA_ICON[helpline.via]} size={20} color="onPrimary" />
          </View>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  row: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  action: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: minTouchTarget,
    justifyContent: 'center',
    width: minTouchTarget,
  },
});
