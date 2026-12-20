import type { Reflection } from '@/domain/cards/types';

/** Saved cards whose reminder has come round, so Home can offer the look back. */
export function dueRevisits(reflections: Reflection[], now = new Date()): Reflection[] {
  return reflections.filter(
    (reflection) =>
      reflection.reminder !== null &&
      !reflection.resolved &&
      new Date(reflection.reminder.at).getTime() <= now.getTime(),
  );
}

export type Progress = {
  saved: number;
  revisited: number;
  conversations: number;
  boundaries: number;
  resolved: number;
};

/** Plain counts of what the person has done. Never a score, a streak or a grade. */
export function progressOf(reflections: Reflection[]): Progress {
  const took = (reflection: Reflection) =>
    reflection.revisits.some((revisit) => revisit.stepTaken === 'yes');
  const kind = (reflection: Reflection) => reflection.nextStep?.kind;
  return {
    saved: reflections.length,
    revisited: reflections.filter((r) => r.revisits.length > 0).length,
    conversations: reflections.filter(
      (r) => took(r) && (kind(r) === 'ask' || kind(r) === 'express'),
    ).length,
    boundaries: reflections.filter((r) => took(r) && kind(r) === 'boundary').length,
    resolved: reflections.filter((r) => r.resolved).length,
  };
}
