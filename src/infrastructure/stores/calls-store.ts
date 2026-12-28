import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { CallsState } from '@/application/ports/state';
import type { Call } from '@/domain/calls/types';
import { placed } from '@/domain/sync/history';
import { secureJSONStorage } from '@/infrastructure/storage/secure-json-storage';

let nextLine = 0;

/**
 * A call the phone cut off, such as when the app was closed in the middle of it, never heard that
 * it ended. It ended with its last line, and what the person said can still become a card.
 */
function closed(call: Call): Call {
  if (call.endedAt) {
    return call;
  }
  const said = call.lines.filter((line) => line.speaker === 'you').map((line) => line.text);
  return {
    ...call,
    endedAt: call.lines.at(-1)?.at ?? call.startedAt,
    pending: call.pending || said.join('\n') || null,
  };
}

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
        put: (call) =>
          set((state) => ({ calls: placed(state.calls, call, (item) => item.startedAt) })),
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
      // No call can be going on as the app opens.
      merge: (saved, current) => ({
        ...current,
        calls: ((saved as Partial<CallsState> | undefined)?.calls ?? current.calls).map(closed),
      }),
    },
  ),
);
