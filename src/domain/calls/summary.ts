import type { Call } from '@/domain/calls/types';

/** How long a call lasted, in whole seconds. */
export function callSeconds(call: Pick<Call, 'startedAt' | 'endedAt'>, now = new Date()): number {
  const end = call.endedAt ? new Date(call.endedAt) : now;
  return Math.max(0, Math.round((end.getTime() - new Date(call.startedAt).getTime()) / 1000));
}

/** "0:42", "4:05" or "1:02:30". */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** The first thing the person said, which stands in for a title. */
export function callSummary(call: Pick<Call, 'lines'>): string | null {
  return call.lines.find((line) => line.speaker === 'you')?.text ?? null;
}
