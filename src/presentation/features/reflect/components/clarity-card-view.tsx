import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CARD_LINES, type CardData } from '@/domain/cards/clarity-card';
import { FEELINGS, NEEDS, NEXT_STEPS } from '@/domain/clarity/taxonomy';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { UntangleMark } from '@/presentation/components/untangle-mark';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { NEXT_STEP_ICON } from '@/presentation/features/reflect/icons';
import { useTheme } from '@/presentation/hooks/use-theme';
import { friendlyDate } from '@/presentation/lib/dates';
import { elevation, radius, spacing } from '@/presentation/theme/tokens';

/** The parts of a card that can carry a short explanation, as an example card does. */
export type CardPart = 'happened' | 'feel' | 'know' | 'assume' | 'perspective' | 'matters' | 'next';

function Section({
  label,
  explanation,
  children,
}: {
  label: string;
  /** When given, the label can be tapped to show what this part of the card means. */
  explanation?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!explanation) {
    return (
      <View style={styles.section}>
        <ThemedText variant="overline" color="textMuted" accessibilityRole="header">
          {label}
        </ThemedText>
        {children}
      </View>
    );
  }
  const name = label.charAt(0) + label.slice(1).toLowerCase();
  return (
    <View style={styles.section}>
      <PressableScale
        testID={`explain-${label.toLowerCase().replace(/\s+/g, '-')}`}
        accessibilityRole="button"
        accessibilityLabel={`${name}. What does this mean?`}
        accessibilityState={{ expanded: open }}
        pressedScale={0.98}
        onPress={() => setOpen(!open)}
        style={styles.explainRow}>
        <ThemedText variant="overline" color="textMuted">
          {label}
        </ThemedText>
        <Icon
          name={open ? 'information-circle' : 'information-circle-outline'}
          size={16}
          color="primary"
        />
      </PressableScale>
      {open ? (
        <FadeIn>
          <ThemedText variant="caption" color="primary">
            {explanation}
          </ThemedText>
        </FadeIn>
      ) : null}
      {children}
    </View>
  );
}

function Words({ words }: { words: string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {words.map((word) => (
        <View key={word} style={[styles.chip, { backgroundColor: colors.surfaceMuted }]}>
          <ThemedText variant="label">{word}</ThemedText>
        </View>
      ))}
    </View>
  );
}

function Bullets({ lines }: { lines: string[] }) {
  return (
    <View style={styles.bullets}>
      {lines.slice(0, CARD_LINES).map((line) => (
        <View key={line} style={styles.bullet}>
          <ThemedText variant="callout" color="textMuted">
            •
          </ThemedText>
          <ThemedText variant="callout" style={styles.flex}>
            {line}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/**
 * The Clarity Card, in the order the session made it: what happened, what I feel, what I know,
 * what I may be assuming, another perspective, what matters to me, and my next step. Quiet and
 * editorial, so it reads in under a minute.
 */
export function ClarityCardView({
  card,
  footer,
  example = false,
  explain,
}: {
  card: CardData;
  footer?: ReactNode;
  /** A made-up card, as onboarding shows: labelled as an example, with no date. */
  example?: boolean;
  /** Short explanations to show when a part's label is tapped. */
  explain?: Partial<Record<CardPart, string>>;
}) {
  const { colors } = useTheme();
  const divider = { backgroundColor: colors.border };
  const step = card.nextStep ? NEXT_STEPS[card.nextStep.kind] : null;

  return (
    <View
      testID={example ? 'example-card' : 'clarity-card'}
      style={[styles.card, { backgroundColor: colors.surface, boxShadow: elevation.lifted }]}>
      <View style={[styles.header, { backgroundColor: colors.primarySoft }]}>
        <View style={styles.headerRow}>
          <View style={[styles.mark, { backgroundColor: colors.primary }]}>
            <UntangleMark size={16} />
          </View>
          <ThemedText
            testID="card-label"
            variant="overline"
            color="primary"
            accessibilityLabel={example ? 'Example Clarity Card' : 'Clarity Card'}
            style={styles.flex}>
            {example ? 'EXAMPLE CLARITY CARD' : 'CLARITY CARD'}
          </ThemedText>
          {example ? null : (
            <ThemedText variant="caption" color="textMuted">
              {friendlyDate(card.date)}
            </ThemedText>
          )}
        </View>
        <ThemedText variant="title" accessibilityRole="header">
          {card.title}
        </ThemedText>
      </View>

      <View style={styles.body}>
        {card.concern ? <CrisisCard concern="abuse" /> : null}

        <Section label="WHAT HAPPENED" explanation={explain?.happened}>
          <ThemedText variant="callout">{card.summary}</ThemedText>
        </Section>
        {card.feelings.length > 0 ? (
          <Section label="WHAT I FEEL" explanation={explain?.feel}>
            <Words words={card.feelings.map((id) => FEELINGS[id].label)} />
          </Section>
        ) : null}

        {card.known.length > 0 || card.assumed.length > 0 ? (
          <View style={[styles.divider, divider]} />
        ) : null}
        {card.known.length > 0 ? (
          <Section label="WHAT I KNOW" explanation={explain?.know}>
            <Bullets lines={card.known} />
          </Section>
        ) : null}
        {card.assumed.length > 0 ? (
          <Section label="WHAT I MAY BE ASSUMING" explanation={explain?.assume}>
            <Bullets lines={card.assumed} />
          </Section>
        ) : null}

        {card.perspective ? (
          <>
            <View style={[styles.divider, divider]} />
            <Section label="ANOTHER PERSPECTIVE" explanation={explain?.perspective}>
              <View style={[styles.quote, { borderLeftColor: colors.primary }]}>
                <ThemedText variant="body" style={styles.perspective}>
                  {card.perspective}
                </ThemedText>
              </View>
            </Section>
          </>
        ) : null}

        {card.needs.length > 0 || step ? <View style={[styles.divider, divider]} /> : null}
        {card.needs.length > 0 ? (
          <Section label="WHAT MATTERS TO ME" explanation={explain?.matters}>
            <Words words={card.needs.map((id) => NEEDS[id].label)} />
          </Section>
        ) : null}
        {step && card.nextStep ? (
          <Section label="MY NEXT STEP" explanation={explain?.next}>
            <View style={[styles.step, { backgroundColor: colors.primarySoft }]}>
              <Icon name={NEXT_STEP_ICON[card.nextStep.kind]} size={20} color="primary" />
              <View style={styles.flex}>
                <ThemedText variant="label" color="primary">
                  {step.label}
                </ThemedText>
                {card.nextStep.note ? (
                  <ThemedText variant="callout">{card.nextStep.note}</ThemedText>
                ) : null}
              </View>
            </View>
          </Section>
        ) : null}
        {footer}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  // A tinted band, like the cover of a notebook, so the card reads as something kept.
  header: {
    gap: spacing.sm,
    padding: spacing.md + spacing.xs,
    paddingBottom: spacing.md,
  },
  body: {
    gap: spacing.md,
    padding: spacing.md + spacing.xs,
  },
  quote: {
    borderLeftWidth: 3,
    paddingLeft: spacing.sm + spacing.xs,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  mark: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  section: {
    gap: spacing.xs + 2,
  },
  explainRow: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 32,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  chip: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.xs,
  },
  bullets: {
    gap: spacing.xs,
  },
  bullet: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  perspective: {
    fontStyle: 'italic',
  },
  step: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.sm + spacing.xs,
  },
  flex: {
    flex: 1,
  },
});
