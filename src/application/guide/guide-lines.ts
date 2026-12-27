import type { CardData } from '@/domain/cards/clarity-card';
import { FEELINGS, NEEDS, NEXT_STEPS, TRAPS } from '@/domain/clarity/taxonomy';
import type { FeelingId, Line, LineSide, NeedId, NextStep } from '@/domain/clarity/types';
import type { SupportMode } from '@/domain/onboarding/types';

/**
 * Everything the guide says, in the chat and aloud on a call. Warm, calm and tentative: it
 * reflects and lays things out, but never decides for anyone or labels anyone. `text` is shown;
 * `spoken` is said on a call where the chat would show a card instead.
 */
export type GuideLine = { text: string; spoken?: string; why?: string };

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const asSentence = (text: string) => upperFirst(/[.!?…]$/.test(text) ? text : `${text}.`);

/** "a", "a and b", "a, b and c". */
export function listOf(items: string[]): string {
  if (items.length <= 1) {
    return items[0] ?? '';
  }
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

const SECOND_PERSON: [RegExp, string][] = [
  [/\bI am\b/g, 'you are'],
  [/\bI['’]m\b/g, 'you’re'],
  [/\bI['’]ve\b/g, 'you’ve'],
  [/\bI['’]ll\b/g, 'you’ll'],
  [/\bI['’]d\b/g, 'you’d'],
  [/\bI was\b/g, 'you were'],
  [/\bI\b/g, 'you'],
  [/\bmyself\b/gi, 'yourself'],
  [/\bmine\b/gi, 'yours'],
  [/\bmy\b/gi, 'your'],
  [/\bme\b/gi, 'you'],
];

/** The person's own words, turned around for the guide to say back: "I texted" becomes "You texted". */
export function toYou(text: string): string {
  return asSentence(
    SECOND_PERSON.reduce((words, [pattern, swap]) => words.replace(pattern, swap), text),
  );
}

const feelingWords = (feelings: FeelingId[]) =>
  feelings.map((id) => lowerFirst(FEELINGS[id].label));
const needWords = (needs: NeedId[]) => needs.map((id) => lowerFirst(NEEDS[id].label));

function feelingsSentence(feelings: FeelingId[], needs: NeedId[]): string {
  const felt = feelings.length
    ? `It sounds like you might be feeling ${listOf(feelingWords(feelings))}.`
    : 'I’m not sure yet what you’re feeling.';
  const matters = needs.length
    ? ` And it sounds like ${listOf(needWords(needs))} ${needs.length > 1 ? 'matter' : 'matters'} to you here.`
    : '';
  return `${felt}${matters}`;
}

export const OPENER: GuideLine = {
  text: 'What’s on your mind? Take your time, and write it however it comes out.',
  spoken: 'Hi. What’s on your mind? Take your time.',
};

/**
 * How the evening call opens. It asks about the day, points gently at the people in it, and
 * leaves room to say nothing much.
 */
export const EVENING_OPENER: GuideLine = {
  text: 'How did today go? If someone’s on your mind, we can talk it through.',
  spoken:
    'Hi. How did today go? If someone’s on your mind, we can talk it through. Take your time.',
};

/** A greeting for the time of day. Late at night it's a plain hello, never a remark on the hour. */
export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) {
    return 'Good morning.';
  }
  if (hour >= 12 && hour < 17) {
    return 'Good afternoon.';
  }
  if (hour >= 17 && hour < 22) {
    return 'Good evening.';
  }
  return 'Hi.';
}

/**
 * The first question for each support mode the person picked in onboarding. It's only where the
 * talk starts: they can take it anywhere, and the guide follows them.
 */
export const OPENING_QUESTIONS: Record<SupportMode, string> = {
  listen: 'What’s been weighing on you?',
  understand: 'What happened, and what part of it is bothering you most?',
  decide: 'What are you trying to figure out?',
  wording: 'What are you finding difficult to say?',
};

/** How a new conversation opens: "What's on your mind?", or the question for their support mode. */
export function openerFor(mode: SupportMode | null): GuideLine {
  if (!mode) {
    return OPENER;
  }
  const question = OPENING_QUESTIONS[mode];
  return {
    text: `${question} Take your time, and write it however it comes out.`,
    spoken: `Hi. ${question} Take your time.`,
  };
}

/** The opener for a fresh start, when someone comes back to the chat after a while. */
export function freshOpener(hour: number, mode: SupportMode | null = null): GuideLine {
  const question = mode ? OPENING_QUESTIONS[mode] : 'What’s on your mind?';
  return {
    text: `${greeting(hour)} ${question} Take your time, and write it however it comes out.`,
  };
}

/** Coming back to a talk that's still open: the person decides whether to carry on. */
export const WELCOME_BACK: GuideLine = {
  text: 'Welcome back. Do you want to pick up where you left off, or start fresh?',
};

export const CARRY_ON: GuideLine = { text: 'Okay. Carry on whenever you’re ready.' };

/** Said before each follow-up question on a call, in turn. */
export const ACKNOWLEDGEMENTS = ['Thank you for telling me.', 'Okay. That helps.'];

export function followUpLine(question: { text: string; why: string }, index: number): GuideLine {
  return {
    text: question.text,
    why: question.why,
    spoken: `${ACKNOWLEDGEMENTS[index % ACKNOWLEDGEMENTS.length]} ${question.text}`,
  };
}

export function feelingsLine(
  reflection: string,
  feelings: FeelingId[],
  needs: NeedId[],
): GuideLine {
  const heard = reflection ? `${reflection} ` : '';
  const sentence = feelingsSentence(feelings, needs);
  return {
    text: `${heard}${sentence} Does that fit? Change anything that doesn’t.`,
    spoken: `${heard}${sentence} Does that sound right?`,
  };
}

export function feelingsUpdatedLine(feelings: FeelingId[], needs: NeedId[]): GuideLine {
  return { text: `Thanks. ${feelingsSentence(feelings, needs)} Does that fit better?` };
}

export const FEELINGS_UNCLEAR: GuideLine = {
  text: 'What would you call it, in your own words?',
};

export function sortLine(lines: Line[], unknowns: string[], honestQuestion: string): GuideLine {
  const known = lines.filter((line) => line.side === 'known');
  const assumed = lines.filter((line) => line.side === 'assumed');
  const habit = assumed.find((line) => line.trap)?.trap;
  const spoken = [
    known.length
      ? `Here’s what you know for sure. ${known.map((line) => toYou(line.text)).join(' ')}`
      : 'There isn’t much you know for sure yet.',
    assumed.length
      ? `And here’s what you might be assuming. ${assumed.map((line) => toYou(line.text)).join(' ')}`
      : '',
    habit ? `That might be ${TRAPS[habit.id].spoken}.` : '',
    unknowns[0] ? `What you don’t know yet: ${lowerFirst(unknowns[0].replace(/[.?]+$/, ''))}.` : '',
    honestQuestion ? `One question worth asking yourself: ${honestQuestion}` : '',
    'Does that seem right? You can also tell me anything to add.',
  ];
  return {
    text: 'Let’s separate what you know from what you might be assuming. Tap a line to change it, or tell me anything to add.',
    spoken: spoken.filter(Boolean).join(' '),
  };
}

export function addedLine(side: LineSide): GuideLine {
  return {
    text: `Got it. I’ve added that to what you ${side === 'known' ? 'know' : 'might be assuming'}. Anything else, or shall we go on?`,
  };
}

export const SORT_UNCLEAR: GuideLine = {
  text: 'What should change? Tell me something you know for sure, or tap a line to fix it.',
  spoken: 'What should change? Tell me something you know for sure.',
};

const ORDINAL_WORDS = ['First', 'Second', 'Third'];

export function perspectivesLine(perspectives: string[]): GuideLine {
  return {
    text: 'A few other ways to see it. None of these is the answer, and your worry may still be right. Which feels most possible?',
    spoken: `Here are a few other ways to see it. ${perspectives
      .map((perspective, index) => `${ORDINAL_WORDS[index]}: ${perspective}`)
      .join(' ')} Which one feels most possible?`,
  };
}

export const PERSPECTIVE_PICKED: GuideLine = { text: 'That one goes on your card.' };

export const PERSPECTIVE_UNCLEAR: GuideLine = {
  text: 'Which one feels most possible? You can say the first, the second or the third.',
};

/**
 * Said when the situation seems clear, or after a long talk. The person decides: they can make
 * the card now, or keep talking.
 */
export const OFFER_CARD: GuideLine = {
  text: 'Whenever you’re ready, I can put all of this on a Clarity Card. Or we can keep talking.',
  spoken:
    'Whenever you’re ready, I can put all of this on a Clarity Card. Just say so, or keep talking.',
};

/** While the card is being made from the conversation. */
export const MAKING_CARD: GuideLine = { text: 'Okay. Let me put it all together.' };

export const NEXT_STEP: GuideLine = {
  text: 'What feels right for now? There’s no wrong choice, and you can change your mind later.',
  spoken:
    'What feels right for now? You could ask, wait, tell them how it affected you, set a boundary, let it go, or reflect more. There’s no wrong choice.',
};

export const NEXT_STEP_UNCLEAR: GuideLine = {
  text: 'Which feels closest: ask, wait, tell them how it affected you, set a boundary, let it go, or reflect more?',
};

export function chosenLine(step: NextStep): GuideLine {
  const verb = NEXT_STEPS[step.kind].verb;
  return {
    text: step.note
      ? `So your next step is to ${verb}: “${step.note}”.`
      : `So your next step is to ${verb}.`,
  };
}

export function cardLine(card: CardData): GuideLine {
  const felt = card.feelings.length
    ? ` You’re feeling ${listOf(feelingWords(card.feelings))}.`
    : '';
  const step = card.nextStep ? ` Your next step is to ${NEXT_STEPS[card.nextStep.kind].verb}.` : '';
  return {
    text: 'Here’s your Clarity Card. Save it, or change anything first.',
    spoken: `I’ve put it all on your Clarity Card.${felt}${step} When you end the call, you can look it over and save it.`,
  };
}

export const DONE: GuideLine = {
  text: 'You don’t need to solve the whole situation right now. You’ve taken a step toward understanding it.',
};

export const CONCERN: GuideLine = {
  text: 'What you’re describing isn’t okay. Being hurt, threatened or controlled is never your fault, and you deserve to feel safe.',
  spoken:
    'What you’re describing isn’t okay. Being hurt, threatened or controlled is never your fault, and you deserve to feel safe. The people on your screen can help, for free, any time.',
};

export const SUPPORT: GuideLine = {
  text: 'It sounds like things are really heavy right now. You deserve support, and these people can help, for free, any time.',
  spoken:
    'It sounds like things are really heavy right now. You deserve support, and the people on your screen can help, for free, any time.',
};

export const OFFLINE: GuideLine = {
  text: 'I couldn’t reach the AI just now. Check your connection, then send that again.',
};

/** The server says the free sessions are used up. Plans aren't offered mid-session. */
export const FREE_LIMIT: GuideLine = {
  text: 'Your free sessions are used up, so I can’t start a new one right now. Your saved cards are still yours.',
};

/** A free chat has had all its replies: the guide moves on to the card, with what's there. */
export const FREE_REPLIES_DONE: GuideLine = {
  text: 'That’s as far as a free session goes. Let me put what you’ve shared on a Clarity Card.',
};

/** A free call has reached its two minutes, with something to put on a card. */
export const CALL_TIME_UP: GuideLine = {
  text: 'That’s our two minutes. Let me put what you’ve shared on a Clarity Card.',
};

/** A free call has reached its two minutes before there was anything to lay out. */
export const CALL_TIME_UP_EARLY: GuideLine = {
  text: 'That’s our two minutes for this call. You can pick this up in the chat whenever you like.',
};
