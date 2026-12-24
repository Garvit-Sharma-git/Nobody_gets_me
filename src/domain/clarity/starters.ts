import type { Interest } from '@/domain/clarity/taxonomy';

/**
 * Starter prompts: a way into a new chat for someone who doesn't know where to begin. A tap puts
 * the words in the message box for them to change; nothing is ever sent by itself.
 */

/** One for each kind of situation someone can pick. */
export const STARTER_PROMPTS: Record<Interest, string> = {
  overthinking: 'I can’t stop replaying a conversation.',
  decisions: 'I’m stuck between two choices.',
  work: 'Something happened at work or school and I’m not sure how to respond.',
  dating: 'I’m getting mixed signals and don’t know what to make of them.',
  friendship: 'I feel like someone close to me has been distant lately.',
  communication: 'There’s something I want to say, but I don’t know how to put it into words.',
};

/** For someone who picked nothing, and to fill the rest of the three. */
export const GENERAL_STARTERS = [
  'I can’t stop replaying a conversation.',
  'I’m not sure how to interpret something that happened.',
  'I need help figuring out what to say next.',
];

/** Never more than this many, so they sit in two rows at most. */
export const STARTERS_SHOWN = 3;

/**
 * Three prompts: one for each interest, in the order the person picked them, then general ones,
 * with nothing said twice.
 */
export function startersFor(interests: Interest[]): string[] {
  const picked = interests
    .map((interest) => STARTER_PROMPTS[interest])
    .filter((prompt): prompt is string => Boolean(prompt));
  return [...new Set([...picked, ...GENERAL_STARTERS])].slice(0, STARTERS_SHOWN);
}
