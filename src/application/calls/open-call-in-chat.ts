import type { Guide } from '@/application/guide/guide';
import type { Port, SessionState } from '@/application/ports/state';
import type { Call } from '@/domain/calls/types';

/**
 * Opens a call's conversation in the chat, where it was left: often at the Clarity Card, ready
 * to look over and save. Words heard just before the call ended get their answer here. A call
 * where crisis words came up never becomes a card. It replaces whatever was in the chat.
 */
export function createOpenCallInChat({ chat, guide }: { chat: Port<SessionState>; guide: Guide }) {
  return async function openCallInChat(call: Call): Promise<boolean> {
    if (call.concern) {
      return false;
    }
    if (call.snapshot) {
      chat.getState().restore(call.snapshot);
    } else if (call.session?.text) {
      await guide.resumeFrom({ callId: call.id, ...call.session });
    } else if (!call.pending) {
      return false;
    } else {
      chat.getState().begin(call.id);
      guide.openConversation();
    }
    if (call.pending) {
      await guide.reply(call.pending);
    }
    return true;
  };
}
