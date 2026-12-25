import type { CardData } from '@/domain/cards/clarity-card';
import type { Interest } from '@/domain/clarity/taxonomy';
import type { LineSide } from '@/domain/clarity/types';
import type { SupportMode } from '@/domain/onboarding/types';
import type { IconName } from '@/presentation/components/icon';
import type { CardPart } from '@/presentation/features/reflect/components/clarity-card-view';
import type { ColorName } from '@/presentation/theme/colors';

/**
 * The quick exercise before signing up: one made-up situation, and three thoughts about it. One
 * is something you can see; two are guesses that might be true. There's no score and nothing is
 * kept: it only shows the app's one big idea by doing it.
 */
export const EXERCISE: {
  situation: string;
  /** The made-up message in the scene, and what the phone shows under it. */
  sent: { text: string; status: string };
  options: { id: string; text: string; side: LineSide }[];
  feedback: Record<LineSide, { title: string; line: string }>;
  closing: string;
} = {
  situation: 'Someone hasn’t replied to your message.',
  sent: { text: 'Still on for Friday?', status: 'Delivered 3h ago' },
  options: [
    { id: 'no-reply', text: 'They haven’t replied to my message.', side: 'known' },
    { id: 'ignoring', text: 'They’re deliberately ignoring me.', side: 'assumed' },
    { id: 'upset', text: 'I’ve done something to upset them.', side: 'assumed' },
  ],
  feedback: {
    known: {
      title: 'That’s a fact.',
      line: 'You can see that they haven’t replied. You don’t know why yet.',
    },
    assumed: {
      title: 'That’s an assumption.',
      line: 'It might be true, but you don’t have enough to know yet.',
    },
  },
  closing: 'Knowing the difference is the first step toward clarity.',
};

export const INTEREST_LOOK: Record<Interest, { icon: IconName; tint: ColorName }> = {
  overthinking: { icon: 'repeat-outline', tint: 'lavender' },
  dating: { icon: 'heart-outline', tint: 'rose' },
  friendship: { icon: 'people-outline', tint: 'mint' },
  work: { icon: 'briefcase-outline', tint: 'peach' },
  decisions: { icon: 'git-branch-outline', tint: 'roseSoft' },
  communication: { icon: 'chatbubble-ellipses-outline', tint: 'butter' },
};

/** The four support modes, as the person picks them, with a line on what each one means. */
export const SUPPORT_OPTIONS: Record<
  SupportMode,
  { label: string; line: string; icon: IconName; tint: ColorName }
> = {
  listen: {
    label: 'Just listen',
    line: 'Room to get it out, before any advice.',
    icon: 'chatbubbles-outline',
    tint: 'mint',
  },
  understand: {
    label: 'Help me understand',
    line: 'Untangle what I know from what I’m guessing.',
    icon: 'layers-outline',
    tint: 'lavender',
  },
  decide: {
    label: 'Help me decide',
    line: 'Think through my options. The choice stays mine.',
    icon: 'compass-outline',
    tint: 'peach',
  },
  wording: {
    label: 'Help me find the right words',
    line: 'Work out what I want to say, and how.',
    icon: 'create-outline',
    tint: 'butter',
  },
};

/** What each part of a Clarity Card means, shown when its label is tapped on the example. */
export const CARD_EXPLAINERS: Record<CardPart, string> = {
  happened: 'Just what happened, in a sentence or two, before any reading of it.',
  feel: 'Suggestions, from what you share. You can change any of them.',
  know: 'Things you saw or heard for yourself.',
  assume: 'Something you think may be happening, but haven’t confirmed yet.',
  perspective: 'One possibility, not the answer. Your worry may still be right.',
  matters: 'What seems to matter to you underneath the feeling.',
  next: 'Yours to choose, or to leave for later. The app never picks it for you.',
};

/** The date on an example card. It's labelled as an example, so the date is never shown. */
const EXAMPLE_DATE = '2026-01-01T12:00:00.000Z';

const example = (card: Omit<CardData, 'date' | 'concern'>): CardData => ({
  ...card,
  date: EXAMPLE_DATE,
  concern: null,
});

/**
 * Made-up cards, always labelled as examples: one for each kind of situation someone can pick,
 * written to the same rules as a real card. Tentative, no labels, and the worry taken seriously.
 */
export const PREVIEW_CARDS: Record<Interest, CardData> = {
  friendship: example({
    title: 'When a friend stops making plans',
    summary: 'A friend who used to make plans regularly has become less responsive.',
    feelings: ['left-out', 'uncertain'],
    needs: ['belonging', 'fairness'],
    known: ['They’ve been starting fewer plans lately.'],
    assumed: ['They might not value the friendship anymore.'],
    perspective:
      'There could be a change in the friendship, or something unrelated might be taking up their time.',
    nextStep: { kind: 'ask', note: 'Ask them whether anything has changed.' },
  }),
  dating: example({
    title: 'Mixed signals',
    summary: 'We’ve been talking for a few weeks. Some days they reply fast, some days not at all.',
    feelings: ['confused', 'anxious'],
    needs: ['clarity', 'consistency'],
    known: ['Their replies come fast on some days and slowly on others.'],
    assumed: ['They’re losing interest in me.'],
    perspective:
      'One possibility is that their week is uneven. Another is that they’re unsure too. The timing alone can’t tell you which.',
    nextStep: { kind: 'ask', note: 'Ask what they’re looking for.' },
  }),
  work: example({
    title: 'Overlooked in a group project',
    summary: 'In our team meeting, my idea was skipped, and later a similar one was praised.',
    feelings: ['frustrated', 'disappointed'],
    needs: ['appreciation', 'fairness'],
    known: ['The meeting moved on before my idea was discussed.'],
    assumed: ['Nobody on the team takes me seriously.'],
    perspective:
      'The meeting may have been rushed, or the idea may not have been heard clearly. Wanting credit for it is fair either way.',
    nextStep: {
      kind: 'express',
      note: 'Share the idea again, in writing, before the next meeting.',
    },
  }),
  decisions: example({
    title: 'Stay, or take the new offer',
    summary: 'I have a job offer that pays more, but it means moving away from my friends.',
    feelings: ['uncertain', 'overwhelmed'],
    needs: ['clarity', 'closeness'],
    known: ['The offer pays more and is in another city.'],
    assumed: ['If I choose wrong, I can’t undo it.'],
    perspective:
      'Some parts of this might be easier to change later than others. Knowing which could make it feel less final.',
    nextStep: { kind: 'reflect', note: 'Write down what matters most, then decide.' },
  }),
  communication: example({
    title: 'Something I haven’t said',
    summary: 'My roommate keeps borrowing my things without asking, and I haven’t said anything.',
    feelings: ['frustrated', 'uncertain'],
    needs: ['respect', 'honesty'],
    known: ['My things have been borrowed without asking a few times.'],
    assumed: ['If I bring it up, it’ll turn into a fight.'],
    perspective:
      'They may not realize it bothers you, or they may. Saying it plainly is one way to find out.',
    nextStep: { kind: 'boundary', note: 'Ask them to check with me first.' },
  }),
  overthinking: example({
    title: 'Replaying one conversation',
    summary: 'After dinner with friends, I keep going over something I said.',
    feelings: ['embarrassed', 'anxious'],
    needs: ['reassurance', 'belonging'],
    known: ['It went quiet for a moment after I said it.'],
    assumed: ['Everyone thought I was rude.'],
    perspective:
      'A pause can mean a lot of things. It might have landed badly, or people might just have been thinking.',
    nextStep: { kind: 'wait', note: 'Give it a day, then see how it feels.' },
  }),
};

/** Without an interest, what helps most picks the closest example. */
const BY_SUPPORT_MODE: Record<SupportMode, Interest> = {
  listen: 'overthinking',
  understand: 'friendship',
  decide: 'decisions',
  wording: 'communication',
};

/** The general example, for when nothing picked points to another. */
export const GENERAL_PREVIEW = PREVIEW_CARDS.friendship;

/**
 * The example card for what the person picked, never at random: the first interest they picked
 * that has an example, in the order they picked them; or, with no interests, the one for what
 * helps them most; or else the general one.
 */
export function previewCardFor(interests: Interest[], mode: SupportMode | null): CardData {
  const first = interests.find((interest) => PREVIEW_CARDS[interest]);
  if (first) {
    return PREVIEW_CARDS[first];
  }
  if (interests.length > 0 || !mode) {
    return GENERAL_PREVIEW;
  }
  return PREVIEW_CARDS[BY_SUPPORT_MODE[mode]] ?? GENERAL_PREVIEW;
}
