import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Call, TranscriptLine } from '@/features/calls/types';
import { secureJSONStorage } from '@/lib/secure-json-storage';

type CallsState = {
  calls: Call[];
  begin: (call: Call) => void;
  addLine: (callId: string, line: Pick<TranscriptLine, 'speaker' | 'text'>) => void;
  update: (callId: string, changes: Partial<Omit<Call, 'id'>>) => void;
  finish: (callId: string) => void;
  remove: (callId: string) => void;
  clear: () => void;
};

let nextLine = 0;

/**
 * Every call and its transcript, encrypted on this phone. Lines are saved as they happen, so a
 * call that's cut off still keeps what was said.
 */
export const useCallsStore = create<CallsState>()(
  persist(
    (set) => {
      const change = (callId: string, update: (call: Call) => Call) =>
        set((state) => ({
          calls: state.calls.map((call) => (call.id === callId ? update(call) : call)),
        }));
      return {
        calls: [],
        begin: (call) => set((state) => ({ calls: [call, ...state.calls] })),
        addLine: (callId, line) =>
          change(callId, (call) => ({
            ...call,
            lines: [
              ...call.lines,
              {
                ...line,
                text: line.text.trim(),
                id: `t${Date.now().toString(36)}${(nextLine += 1)}`,
                at: new Date().toISOString(),
              },
            ],
          })),
        update: (callId, changes) => change(callId, (call) => ({ ...call, ...changes })),
        finish: (callId) =>
          change(callId, (call) =>
            call.endedAt ? call : { ...call, endedAt: new Date().toISOString() },
          ),
        remove: (callId) =>
          set((state) => ({ calls: state.calls.filter((call) => call.id !== callId) })),
        clear: () => set({ calls: [] }),
      };
    },
    {
      name: 'ngm.calls',
      version: 1,
      storage: secureJSONStorage,
      partialize: ({ calls }) => ({ calls }),
    },
  ),
);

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
