import type { Interest } from '@/domain/clarity/taxonomy';
import type { LineSide } from '@/domain/clarity/types';
import type { Habit } from '@/domain/onboarding/types';
import type { IconName } from '@/presentation/components/icon';
import type { ColorName } from '@/presentation/theme/colors';

/** The worries that crowd in around a one-letter reply on the welcome screen. */
export const THOUGHTS: {
  text: string;
  tint: ColorName;
  /** Where the bubble sits on the stage, as percentages. */
  at: { top: `${number}%`; left?: `${number}%`; right?: `${number}%` };
  rotate: number;
}[] = [
  { text: 'Are they mad at me?', tint: 'peach', at: { top: '29%', right: '5%' }, rotate: 4 },
  { text: 'Did I say too much?', tint: 'lavender', at: { top: '45%', left: '5%' }, rotate: -5 },
  { text: 'Should I text again?', tint: 'butter', at: { top: '61%', right: '7%' }, rotate: -3 },
  { text: 'I ruined it.', tint: 'rose', at: { top: '78%', left: '10%' }, rotate: 5 },
  { text: 'Was it the emoji?', tint: 'mint', at: { top: '82%', right: '8%' }, rotate: 2 },
];

type SortLine = {
  id: string;
  text: string;
  tint: ColorName;
  /** Shown once it's sorted. It names the thought, because the next one is already on top. */
  takeaway: string;
  /** Short enough for a chip: on the side the person picked, or one on each when it's both. */
  chip: string | Record<LineSide, string>;
};

/**
 * Three thoughts to sort into "I know this" and "I'm guessing". There's no score and no wrong
 * answer, so a takeaway is the same for both sides, and never says a worry isn't true.
 */
export const SORT_LINES: SortLine[] = [
  {
    id: 'noon',
    tint: 'surface',
    text: 'They haven’t replied since noon.',
    takeaway: '“No reply since noon” is right there on your phone. You know it.',
    chip: 'No reply since noon',
  },
  {
    id: 'purpose',
    tint: 'lavender',
    text: 'They’re ignoring me on purpose.',
    takeaway: '“On purpose” might be true. The silence is the part you can see.',
    chip: 'It’s on purpose',
  },
  {
    id: 'seen',
    tint: 'butter',
    text: 'Left on read.\nThey don’t care.',
    takeaway: 'That last one was both. Split them, and your next step is easier to see.',
    chip: { known: 'Left on read', assumed: 'They don’t care' },
  },
];

/** The chips on each side once every thought is sorted. */
export function sortedChips(placed: LineSide[]): Record<LineSide, string[]> {
  const chips: Record<LineSide, string[]> = { known: [], assumed: [] };
  SORT_LINES.forEach(({ chip }, index) => {
    if (typeof chip === 'string') {
      chips[placed[index]].push(chip);
    } else {
      chips.known.push(chip.known);
      chips.assumed.push(chip.assumed);
    }
  });
  return chips;
}

export const SIDE_LABEL: Record<LineSide, string> = {
  known: 'I know this',
  assumed: 'I’m guessing',
};

export const INTEREST_LOOK: Record<Interest, { icon: IconName; tint: ColorName }> = {
  dating: { icon: 'heart-outline', tint: 'rose' },
  friendship: { icon: 'people-outline', tint: 'mint' },
  communication: { icon: 'chatbubble-ellipses-outline', tint: 'butter' },
  overthinking: { icon: 'repeat-outline', tint: 'lavender' },
  work: { icon: 'briefcase-outline', tint: 'peach' },
  decisions: { icon: 'git-branch-outline', tint: 'roseSoft' },
};

/** What people often do with a confusing moment, and what the app offers instead. */
export const HABITS: Record<
  Habit,
  { label: string; icon: IconName; tint: ColorName; payoff: string }
> = {
  retype: {
    label: 'Type it, delete it, type it again',
    icon: 'backspace-outline',
    tint: 'peach',
    payoff: 'Say it here before you hit send.',
  },
  'group-chat': {
    label: 'Send a screenshot to the group chat',
    icon: 'images-outline',
    tint: 'mint',
    payoff: 'Your take first. Then the group chat.',
  },
  replay: {
    label: 'Replay it at 2 a.m.',
    icon: 'moon-outline',
    tint: 'lavender',
    payoff: 'Put the 2 a.m. loop on one card.',
  },
  'go-quiet': {
    label: 'Say “it’s fine” and go quiet',
    icon: 'volume-mute-outline',
    tint: 'butter',
    payoff: 'Find the words. Then decide.',
  },
};

export const DEFAULT_PAYOFF = 'Your turn.';

/** A made-up card, always labelled as an example, close to what the person picked. */
export type ExampleCard = { title: string; known: string; assumed: string; next: string };

export const EXAMPLE_CARDS: Record<Interest, ExampleCard> = {
  dating: {
    title: 'Waiting on a reply',
    known: 'I texted on Tuesday. No reply yet.',
    assumed: 'They’ve lost interest.',
    next: 'Ask: “Still up for Friday?”',
  },
  friendship: {
    title: 'Left out of plans',
    known: 'They went out on Saturday without me.',
    assumed: 'They don’t want me there.',
    next: 'Ask to come along next time.',
  },
  communication: {
    title: 'Canceled on again',
    known: 'They canceled twice this month.',
    assumed: 'My time doesn’t matter to them.',
    next: 'Say how it felt, in one line.',
  },
  overthinking: {
    title: 'The joke at dinner',
    known: 'It went quiet after my joke.',
    assumed: 'Everyone thinks I’m weird now.',
    next: 'Wait a day, then see how it feels.',
  },
  work: {
    title: 'A short note from my manager',
    known: 'They wrote “Can we talk tomorrow?”',
    assumed: 'I’m in trouble.',
    next: 'Ask what it’s about, so I can prepare.',
  },
  decisions: {
    title: 'Stay or move',
    known: 'The new job pays more but is further away.',
    assumed: 'If I pick wrong, I can’t undo it.',
    next: 'Reflect more: write down what matters most.',
  },
};

export function exampleCardFor(interests: Interest[]): ExampleCard {
  return EXAMPLE_CARDS[interests[0] ?? 'dating'];
}
