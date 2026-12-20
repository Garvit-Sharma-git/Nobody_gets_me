import { type Interest, STARTERS } from '@/domain/clarity/taxonomy';

/** Up to three starter prompts, the ones closest to what the person said they'd like help with. */
export function startersFor(interests: Interest[]): number[] {
  const score = (index: number) =>
    STARTERS[index].interests.some((interest) => interests.includes(interest)) ? 0 : 1;
  return STARTERS.map((_, index) => index)
    .sort((a, b) => score(a) - score(b) || a - b)
    .slice(0, 3);
}
