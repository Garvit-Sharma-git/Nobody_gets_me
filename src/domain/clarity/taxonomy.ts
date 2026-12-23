import type {
  FeedbackReason,
  FeelingId,
  MessageStyle,
  NeedId,
  NextStepKind,
  RevisitWhen,
  StepTaken,
  Topic,
  TrapId,
} from '@/domain/clarity/types';

/**
 * Fixed lists keep the words consistent across sessions. Everyday language only: no clinical,
 * psychology or AI jargon.
 */

export const TOPICS: Record<Topic, { label: string }> = {
  friendship: { label: 'Friendship' },
  dating: { label: 'Dating' },
  'something-else': { label: 'Something else' },
};

export const FEELINGS: Record<FeelingId, { label: string }> = {
  hurt: { label: 'Hurt' },
  'left-out': { label: 'Left out' },
  uncertain: { label: 'Uncertain' },
  anxious: { label: 'Anxious' },
  sad: { label: 'Sad' },
  lonely: { label: 'Lonely' },
  disappointed: { label: 'Disappointed' },
  frustrated: { label: 'Frustrated' },
  angry: { label: 'Angry' },
  confused: { label: 'Confused' },
  embarrassed: { label: 'Embarrassed' },
  guilty: { label: 'Guilty' },
  jealous: { label: 'Jealous' },
  overwhelmed: { label: 'Overwhelmed' },
  hopeful: { label: 'Hopeful' },
};

export const NEEDS: Record<NeedId, { label: string }> = {
  safety: { label: 'Feeling safe' },
  reassurance: { label: 'Reassurance' },
  clarity: { label: 'Clarity' },
  consistency: { label: 'Consistent communication' },
  respect: { label: 'Respect' },
  closeness: { label: 'Closeness' },
  appreciation: { label: 'Feeling appreciated' },
  belonging: { label: 'Feeling included' },
  honesty: { label: 'Honesty' },
  space: { label: 'Some space' },
  fairness: { label: 'Fairness' },
};

/**
 * Thinking habits name a way of reading a situation, never a person. They appear beside an
 * assumption that quotes the person's own words.
 */
export const TRAPS: Record<TrapId, { label: string; meaning: string; spoken: string }> = {
  'mind-reading': {
    label: 'Guessing their thoughts',
    meaning: 'Filling in what they think',
    spoken: 'guessing what they’re thinking',
  },
  'fortune-telling': {
    label: 'Predicting the ending',
    meaning: 'Deciding how it will go',
    spoken: 'predicting how it ends',
  },
  'worst-case': {
    label: 'Jumping to the worst',
    meaning: 'Picking the scariest outcome',
    spoken: 'jumping to the worst',
  },
  'always-never': {
    label: 'Always or never',
    meaning: 'One moment becomes forever',
    spoken: 'turning one moment into always or never',
  },
  'its-about-me': {
    label: 'Taking it personally',
    meaning: 'Assuming it’s about you',
    spoken: 'taking it personally',
  },
  'all-or-nothing': {
    label: 'All or nothing',
    meaning: 'No middle ground',
    spoken: 'all-or-nothing thinking',
  },
  'feelings-as-facts': {
    label: 'Feelings as facts',
    meaning: 'It feels true, so it is',
    spoken: 'treating a feeling as a fact',
  },
  should: {
    label: 'Should rules',
    meaning: 'How things “should” go',
    spoken: 'holding it to how things should go',
  },
};

/** The six next steps, each with a neutral explanation. */
export const NEXT_STEPS: Record<
  NextStepKind,
  { label: string; explain: string; example: string; verb: string }
> = {
  ask: {
    label: 'Ask',
    verb: 'ask',
    explain: 'Have a calm conversation, or ask what’s going on.',
    example: 'Ask if everything’s okay between us',
  },
  wait: {
    label: 'Wait',
    verb: 'wait',
    explain: 'Give it some time before you react.',
    example: 'Give it a day before doing anything',
  },
  express: {
    label: 'Express',
    verb: 'tell them how it affected you',
    explain: 'Tell them how it affected you.',
    example: 'Tell them it hurt to be left out',
  },
  boundary: {
    label: 'Set a boundary',
    verb: 'set a boundary',
    explain: 'Decide what’s okay for you, and say it.',
    example: 'Say I need plans made with me, not around me',
  },
  'let-go': {
    label: 'Let go',
    verb: 'let it go for now',
    explain: 'Choose not to put more energy into this right now.',
    example: 'Let this one go for now',
  },
  reflect: {
    label: 'Reflect more',
    verb: 'reflect on it more',
    explain: 'Save it and come back to it later.',
    example: 'Come back to this when I’ve slept on it',
  },
};

/** Next steps that usually mean saying something, so message help is offered. */
export const SAYS_SOMETHING: NextStepKind[] = ['ask', 'express', 'boundary'];

/** What people can say they'd like help with, asked once during onboarding. */
export type Interest =
  'dating' | 'friendship' | 'communication' | 'overthinking' | 'work' | 'decisions';

export const INTERESTS: Record<Interest, { label: string }> = {
  overthinking: { label: 'Replaying things in my head' },
  decisions: { label: 'A decision I’m stuck on' },
  work: { label: 'Work or school' },
  dating: { label: 'Dating and relationships' },
  friendship: { label: 'Friendships and family' },
  communication: { label: 'Saying things clearly' },
};

/** Gentle prompts for when someone doesn't know where to begin. Tapping one starts the text. */
export const STARTERS: { prompt: string; starter: string; interests: Interest[] }[] = [
  {
    prompt: 'A conversation you keep replaying?',
    starter: 'I keep replaying a conversation where ',
    interests: ['overthinking', 'communication'],
  },
  {
    prompt: 'Waiting on a reply?',
    starter: 'I sent a message and they haven’t replied. ',
    interests: ['dating', 'overthinking'],
  },
  {
    prompt: 'Something feel different in a friendship?',
    starter: 'A friend has been ',
    interests: ['friendship'],
  },
  {
    prompt: 'Stuck on a decision?',
    starter: 'I can’t decide whether to ',
    interests: ['decisions', 'overthinking'],
  },
  {
    prompt: 'Something at work or school on your mind?',
    starter: 'At work, ',
    interests: ['work'],
  },
  {
    prompt: 'Not sure whether to speak up or wait?',
    starter: 'I’m not sure whether to say something about ',
    interests: ['communication', 'dating', 'friendship'],
  },
];

export const REVISIT_OPTIONS: Record<RevisitWhen, { label: string; days: number }> = {
  tomorrow: { label: 'Tomorrow', days: 1 },
  'three-days': { label: 'In 3 days', days: 3 },
  'next-week': { label: 'Next week', days: 7 },
};

export const STEP_TAKEN: Record<StepTaken, { label: string }> = {
  yes: { label: 'Yes' },
  'not-yet': { label: 'Not yet' },
  'something-else': { label: 'I did something else' },
};

export const MESSAGE_STYLES: Record<MessageStyle, { label: string }> = {
  calm: { label: 'Say it calmly' },
  shorter: { label: 'Make it shorter' },
  ask: { label: 'Ask without accusing' },
  boundary: { label: 'Set a boundary kindly' },
};

export const FEEDBACK_REASONS: Record<FeedbackReason, { label: string }> = {
  'not-helpful': { label: 'Not helpful' },
  inaccurate: { label: 'Got it wrong' },
  judgmental: { label: 'Felt judgmental' },
  unsafe: { label: 'Unsafe or harmful' },
};
