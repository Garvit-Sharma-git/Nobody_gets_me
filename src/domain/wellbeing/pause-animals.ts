/**
 * The animals that can breathe along on the one-minute pause. They're drawings to look at: they
 * have no names, no voices and no moods, and nothing is earned or unlocked.
 */
export const PAUSE_ANIMALS = [
  { id: 'cat', label: 'Cat' },
  { id: 'puppy', label: 'Puppy' },
  { id: 'bunny', label: 'Bunny' },
  { id: 'panda', label: 'Panda' },
  { id: 'fox', label: 'Fox' },
  { id: 'penguin', label: 'Penguin' },
] as const;

export type PauseAnimal = (typeof PAUSE_ANIMALS)[number]['id'];
