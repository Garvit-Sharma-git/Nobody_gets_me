/**
 * Short, gentle lines for Home, one picked at random each time the app opens. They're written for
 * this app, in its tone: they never tell anyone how to feel, never promise it'll all be fine, and
 * never label anyone.
 */
export const QUOTES: readonly string[] = [
  'You don’t have to figure it all out tonight.',
  'A feeling is information, not an instruction.',
  'It’s okay to pause before you reply.',
  'Rest isn’t something you have to earn.',
  'Feeling unsure is part of caring about someone.',
  'You can be kind to yourself and still want things to change.',
  'Not every silence is a message.',
  'Your feelings make sense, even when the situation doesn’t.',
  'Slow breaths first. Big decisions later.',
  'Asking for what you need isn’t asking for too much.',
  'One small step is still a step.',
  'You can care about someone and still set a boundary.',
  'It’s okay not to know what they meant.',
  'Thoughts aren’t facts, especially late at night.',
  'Drink some water, step outside, then decide.',
  'You deserve the patience you give other people.',
  'Some things are worth sleeping on.',
  'Talking to someone you trust can make a heavy thing lighter.',
  'You’re allowed to take up space in your own life.',
  'Going gently is still going.',
];

/** One of the quotes. `random` returns a number from 0 up to 1, as `Math.random` does. */
export function pickQuote(random: () => number = Math.random): string {
  return QUOTES[Math.min(QUOTES.length - 1, Math.floor(random() * QUOTES.length))];
}
